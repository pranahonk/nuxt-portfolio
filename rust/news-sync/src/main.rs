use clap::{Parser, ValueEnum};
use futures::{stream, StreamExt};
use reqwest::{Client, StatusCode};
use scraper::{Html, Selector};
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::{
    collections::HashSet,
    time::{Duration, Instant},
};
use thiserror::Error;
use time::OffsetDateTime;
use url::Url;

const HN_API: &str = "https://hacker-news.firebaseio.com/v0";
const DEVTO_API: &str = "https://dev.to/api";
const MAX_BODY_BYTES: usize = 1_000_000;

#[derive(Parser, Debug)]
struct Args {
    #[command(subcommand)]
    command: Command,
}

#[derive(clap::Subcommand, Debug)]
enum Command {
    Sync {
        #[arg(long)]
        dry_run: bool,
        #[arg(long, value_enum)]
        source: Option<SourceName>,
        #[arg(long, default_value_t = 18)]
        max_runtime_seconds: u64,
    },
}

#[derive(Clone, Debug, ValueEnum)]
enum SourceName {
    HackerNews,
    DevTo,
}

#[derive(Debug, Error)]
enum SyncError {
    #[error("HTTP request failed: {0}")]
    Http(#[from] reqwest::Error),
    #[error("invalid URL: {0}")]
    Url(#[from] url::ParseError),
    #[error("unsafe or unsupported URL: {0}")]
    UnsafeUrl(String),
    #[error("API returned {status}: {body}")]
    Api { status: StatusCode, body: String },
    #[error("ingestion endpoint is not configured")]
    MissingIngestUrl,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
struct Article {
    id: String,
    source: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    source_id: Option<String>,
    url: String,
    canonical_url: String,
    title: String,
    description: String,
    content_html: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    author: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    published_at: Option<String>,
    fetched_at: String,
    tags: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    thumbnail: Option<String>,
    slug: String,
    content_complete: bool,
    content_hash: String,
}

#[derive(Debug, Default, Serialize)]
struct Report {
    candidates: usize,
    fetched: usize,
    added: usize,
    skipped: usize,
    duplicates: usize,
    failed_fetches: usize,
    source_failures: Vec<String>,
    runtime_ms: u128,
    deadline_exhausted: bool,
}

#[derive(Debug, Deserialize)]
struct HnItem {
    id: u64,
    title: Option<String>,
    url: Option<String>,
    score: Option<i64>,
    by: Option<String>,
    time: Option<i64>,
    r#type: Option<String>,
}

#[derive(Debug, Deserialize)]
struct DevArticle {
    id: u64,
    title: String,
    url: String,
    description: Option<String>,
    cover_image: Option<String>,
    social_image: Option<String>,
    user: Option<DevUser>,
    published_at: Option<String>,
}

#[derive(Debug, Deserialize)]
struct DevUser {
    username: Option<String>,
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args = Args::parse();
    match args.command {
        Command::Sync {
            dry_run,
            source,
            max_runtime_seconds,
        } => {
            let report = sync(dry_run, source, Duration::from_secs(max_runtime_seconds)).await?;
            println!("{}", serde_json::to_string_pretty(&report)?);
        }
    }
    Ok(())
}

async fn sync(
    dry_run: bool,
    source: Option<SourceName>,
    budget: Duration,
) -> Result<Report, SyncError> {
    let started = Instant::now();
    let timeout_budget = budget.saturating_sub(Duration::from_millis(50));
    match tokio::time::timeout(timeout_budget, sync_inner(dry_run, source, budget)).await {
        Ok(result) => result,
        Err(_) => Ok(Report {
            runtime_ms: started.elapsed().as_millis(),
            deadline_exhausted: true,
            ..Report::default()
        }),
    }
}

async fn sync_inner(
    dry_run: bool,
    source: Option<SourceName>,
    budget: Duration,
) -> Result<Report, SyncError> {
    let started = Instant::now();
    let client = Client::builder()
        .user_agent("pwijaya-portfolio/news-sync/1.0")
        .timeout(Duration::from_secs(4))
        .build()?;
    let deadline = started + budget;
    let mut report = Report::default();
    let mut articles = Vec::new();

    if source.is_none() || matches!(source, Some(SourceName::HackerNews)) {
        match fetch_hacker_news(&client, deadline).await {
            Ok(mut items) => articles.append(&mut items),
            Err(error) => report.source_failures.push(format!("hacker-news: {error}")),
        }
    }
    if source.is_none() || matches!(source, Some(SourceName::DevTo)) {
        match fetch_dev_to(&client, deadline).await {
            Ok(mut items) => articles.append(&mut items),
            Err(error) => report.source_failures.push(format!("dev-to: {error}")),
        }
    }

    report.candidates = articles.len();
    articles = deduplicate_articles(articles, &mut report.duplicates);

    let fetched: Vec<Article> = stream::iter(articles)
        .map(|article| async { fetch_article(&client, article, deadline).await })
        .buffer_unordered(4)
        .filter_map(|result| async { result.ok() })
        .collect()
        .await;
    report.fetched = fetched.len();
    report.failed_fetches = report
        .candidates
        .saturating_sub(report.duplicates)
        .saturating_sub(report.fetched);

    if !dry_run && !fetched.is_empty() {
        let (added, skipped) = ingest(&client, &fetched).await?;
        report.added = added;
        report.skipped = skipped;
    } else {
        report.added = fetched.len();
    }
    report.deadline_exhausted = Instant::now() >= deadline;
    report.runtime_ms = started.elapsed().as_millis();
    Ok(report)
}

async fn fetch_hacker_news(client: &Client, _deadline: Instant) -> Result<Vec<Article>, SyncError> {
    let ids: Vec<u64> = get_json(client, &format!("{HN_API}/topstories.json")).await?;
    let ids = ids.into_iter().take(80).collect::<Vec<_>>();
    let items: Vec<HnItem> =
        stream::iter(ids)
            .map(|id| async move {
                get_json::<HnItem>(client, &format!("{HN_API}/item/{id}.json")).await
            })
            .buffer_unordered(10)
            .filter_map(|r| async { r.ok() })
            .collect()
            .await;
    Ok(items
        .into_iter()
        .filter(|item| {
            item.r#type.as_deref() == Some("story")
                && item.score.unwrap_or(0) >= 50
                && item.url.is_some()
        })
        .take(20)
        .filter_map(|item| {
            let url = item.url?;
            let author = item.by;
            let byline = author.as_deref().unwrap_or("unknown");
            Some(Article {
                id: stable_id(&url),
                source: "hacker-news".into(),
                source_id: Some(item.id.to_string()),
                url,
                canonical_url: String::new(),
                title: item.title.unwrap_or_else(|| "Untitled".into()),
                description: format!("HN score: {} · by {byline}", item.score.unwrap_or(0)),
                content_html: String::new(),
                author,
                published_at: item.time.map(format_timestamp),
                fetched_at: now(),
                tags: vec!["hacker-news".into(), "tech".into()],
                thumbnail: None,
                slug: String::new(),
                content_complete: false,
                content_hash: String::new(),
            })
        })
        .collect())
}

async fn fetch_dev_to(client: &Client, _deadline: Instant) -> Result<Vec<Article>, SyncError> {
    let mut result = Vec::new();
    for tag in ["ai", "javascript", "programming"] {
        let url = format!("{DEVTO_API}/articles?tag={tag}&per_page=10&top=3");
        let items: Vec<DevArticle> = get_json(client, &url).await?;
        result.extend(items.into_iter().map(|item| Article {
            id: stable_id(&item.url),
            source: "dev-to".into(),
            source_id: Some(item.id.to_string()),
            url: item.url,
            canonical_url: String::new(),
            title: item.title,
            description: item.description.unwrap_or_default(),
            content_html: String::new(),
            author: item.user.and_then(|user| user.username),
            published_at: item.published_at,
            fetched_at: now(),
            tags: vec![tag.into(), "dev-to".into()],
            thumbnail: item.cover_image.or(item.social_image),
            slug: String::new(),
            content_complete: false,
            content_hash: String::new(),
        }));
    }
    Ok(result)
}

async fn fetch_article(
    client: &Client,
    mut article: Article,
    deadline: Instant,
) -> Result<Article, SyncError> {
    if Instant::now() >= deadline {
        return Err(SyncError::MissingIngestUrl);
    }
    if !is_safe_url(&article.url) {
        return Err(SyncError::UnsafeUrl(article.url));
    }
    let response = client.get(&article.url).send().await?;
    if !response.status().is_success() {
        return Err(SyncError::Api {
            status: response.status(),
            body: String::new(),
        });
    }
    let bytes = response.bytes().await?;
    if bytes.len() > MAX_BODY_BYTES {
        return Err(SyncError::Api {
            status: StatusCode::PAYLOAD_TOO_LARGE,
            body: "response too large".into(),
        });
    }
    let html = String::from_utf8_lossy(&bytes);
    let document = Html::parse_document(&html);
    article.canonical_url =
        meta(&document, "link[rel='canonical']", "href").unwrap_or_else(|| article.url.clone());
    if !is_safe_url(&article.canonical_url) {
        article.canonical_url = article.url.clone();
    }
    article.title = meta(&document, "meta[property='og:title']", "content")
        .or_else(|| selector_text(&document, "title"))
        .unwrap_or(article.title);
    article.description = meta(&document, "meta[name='description']", "content")
        .or_else(|| meta(&document, "meta[property='og:description']", "content"))
        .unwrap_or(article.description);
    article.thumbnail = article
        .thumbnail
        .or_else(|| meta(&document, "meta[property='og:image']", "content"));
    article.content_html = selector_html(&document, "article").unwrap_or_default();
    article.slug = slugify(&article.title);
    article.content_complete = !article.content_html.is_empty();
    article.content_hash = format!("{:x}", Sha256::digest(article.content_html.as_bytes()));
    article.fetched_at = now();
    Ok(article)
}

async fn ingest(client: &Client, articles: &[Article]) -> Result<(usize, usize), SyncError> {
    let url = std::env::var("NEWS_INGEST_URL").map_err(|_| SyncError::MissingIngestUrl)?;
    let secret = std::env::var("CRON_SECRET").map_err(|_| SyncError::MissingIngestUrl)?;
    let response = client
        .post(url)
        .bearer_auth(secret)
        .json(&serde_json::json!({"articles": articles}))
        .send()
        .await?;
    if !response.status().is_success() {
        return Err(SyncError::Api {
            status: response.status(),
            body: response.text().await.unwrap_or_default(),
        });
    }
    let result: serde_json::Value = response.json().await?;
    Ok((
        result["added"].as_u64().unwrap_or(0) as usize,
        result["skipped"].as_u64().unwrap_or(0) as usize,
    ))
}

async fn get_json<T: for<'de> Deserialize<'de>>(
    client: &Client,
    url: &str,
) -> Result<T, SyncError> {
    let response = client.get(url).send().await?;
    if !response.status().is_success() {
        return Err(SyncError::Api {
            status: response.status(),
            body: response.text().await.unwrap_or_default(),
        });
    }
    Ok(response.json().await?)
}

fn meta(document: &Html, selector: &str, attribute: &str) -> Option<String> {
    Selector::parse(selector).ok().and_then(|selector| {
        document
            .select(&selector)
            .find_map(|element| element.value().attr(attribute).map(str::to_owned))
    })
}
fn selector_text(document: &Html, selector: &str) -> Option<String> {
    Selector::parse(selector)
        .ok()
        .and_then(|selector| {
            document
                .select(&selector)
                .next()
                .map(|element| element.text().collect::<String>().trim().to_owned())
        })
        .filter(|value| !value.is_empty())
}
fn selector_html(document: &Html, selector: &str) -> Option<String> {
    Selector::parse(selector).ok().and_then(|selector| {
        document
            .select(&selector)
            .next()
            .map(|element| element.html())
    })
}
fn normalize_url(value: &str) -> String {
    value.trim().trim_end_matches('/').to_ascii_lowercase()
}
fn normalize_title(value: &str) -> String {
    value
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
        .to_ascii_lowercase()
}
fn deduplicate_articles(articles: Vec<Article>, duplicates: &mut usize) -> Vec<Article> {
    let mut seen_urls = HashSet::new();
    let mut seen_titles = HashSet::new();
    articles
        .into_iter()
        .filter(|article| {
            let url = normalize_url(&article.url);
            let title = normalize_title(&article.title);
            if !seen_urls.insert(url) || !seen_titles.insert(title) {
                *duplicates += 1;
                false
            } else {
                true
            }
        })
        .collect()
}
fn stable_id(value: &str) -> String {
    format!("{:x}", Sha256::digest(normalize_url(value).as_bytes()))
}
fn slugify(value: &str) -> String {
    let mut slug = String::new();
    for character in value.to_ascii_lowercase().chars() {
        if character.is_ascii_alphanumeric() || character == '-' {
            slug.push(character);
        } else if character.is_ascii_whitespace() && !slug.ends_with('-') {
            slug.push('-');
        }
    }
    slug.trim_matches('-').to_owned()
}
fn is_safe_url(value: &str) -> bool {
    let Ok(url) = Url::parse(value) else {
        return false;
    };
    if url.scheme() != "https" {
        return false;
    }
    let Some(host) = url.host_str() else {
        return false;
    };
    let host = host.to_ascii_lowercase();
    if host == "localhost"
        || host == "0.0.0.0"
        || host == "::1"
        || host.starts_with("127.")
        || host.starts_with("10.")
        || host.starts_with("192.168.")
        || host.starts_with("169.254.")
    {
        return false;
    }
    if let Some(rest) = host.strip_prefix("172.") {
        if let Some(octet) = rest.split('.').next().and_then(|v| v.parse::<u8>().ok()) {
            if (16..=31).contains(&octet) {
                return false;
            }
        }
    }
    true
}
fn now() -> String {
    OffsetDateTime::now_utc()
        .format(&time::format_description::well_known::Rfc3339)
        .unwrap_or_default()
}
fn format_timestamp(value: i64) -> String {
    OffsetDateTime::from_unix_timestamp(value)
        .ok()
        .and_then(|date| {
            date.format(&time::format_description::well_known::Rfc3339)
                .ok()
        })
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn normalizes_urls_and_titles() {
        assert_eq!(
            normalize_url(" HTTPS://Example.com/a/ "),
            "https://example.com/a"
        );
        assert_eq!(normalize_title("A  News   Story"), "a news story");
    }
    #[test]
    fn stable_ids_are_deterministic() {
        assert_eq!(
            stable_id("https://example.com/a"),
            stable_id("https://EXAMPLE.com/a")
        );
    }
    #[test]
    fn extracts_open_graph_metadata() {
        let document = Html::parse_document(
            "<html><head><meta property='og:title' content='Hello'></head></html>",
        );
        assert_eq!(
            meta(&document, "meta[property='og:title']", "content"),
            Some("Hello".into())
        );
    }
    #[test]
    fn parses_hacker_news_fixture() {
        let item: HnItem = serde_json::from_str(
            r#"{"id":42,"title":"Rust news","url":"https://example.com/rust","score":90,"by":"author","time":1700000000,"type":"story"}"#,
        )
        .unwrap();
        assert_eq!(item.id, 42);
        assert_eq!(item.score, Some(90));
        assert_eq!(item.r#type.as_deref(), Some("story"));
    }
    #[test]
    fn parses_dev_to_fixture() {
        let item: DevArticle = serde_json::from_str(
            r#"{"id":7,"title":"Rust","url":"https://dev.to/example/rust","description":"A post","cover_image":"https://cdn.example/image.png","social_image":null,"user":{"username":"writer"},"published_at":"2026-12-30T00:00:00Z"}"#,
        )
        .unwrap();
        assert_eq!(item.id, 7);
        assert_eq!(item.user.unwrap().username.as_deref(), Some("writer"));
    }
    #[test]
    fn rejects_unsafe_urls() {
        assert!(!is_safe_url("http://example.com/article"));
        assert!(!is_safe_url("https://127.0.0.1/article"));
        assert!(!is_safe_url("https://192.168.1.10/article"));
        assert!(is_safe_url("https://example.com/article"));
    }
    #[test]
    fn deduplicates_urls_and_legacy_titles() {
        let article = |url: &str, title: &str| Article {
            id: stable_id(url),
            source: "test".into(),
            source_id: None,
            url: url.into(),
            canonical_url: url.into(),
            title: title.into(),
            description: String::new(),
            content_html: String::new(),
            author: None,
            published_at: None,
            fetched_at: now(),
            tags: vec![],
            thumbnail: None,
            slug: String::new(),
            content_complete: false,
            content_hash: String::new(),
        };
        let mut duplicates = 0;
        let result = deduplicate_articles(
            vec![
                article("https://example.com/story/", "First"),
                article("https://EXAMPLE.com/story", "Different"),
                article("https://example.com/other", "First"),
            ],
            &mut duplicates,
        );
        assert_eq!(result.len(), 1);
        assert_eq!(duplicates, 2);
    }
}
