<template>
  <div class="flex flex-col min-h-screen bg-canvas text-ink transition-colors duration-200">
    <Header />

    <UiPullToRefresh>
      <main class="flex-1 w-full pb-28 sm:pb-0">
        <slot />
      </main>
    </UiPullToRefresh>

    <Footer />
    <MobileTabBar />
    <UiFloatingActionButton />
  </div>
</template>
