<template>
  <div class="card divide-y divide-line" aria-hidden="true">
    <div v-for="i in 6" :key="i" class="flex items-center gap-4 px-5 py-4">
      <span class="skeleton h-10 w-10 rounded-full" />
      <div class="flex-1 space-y-2"><span class="skeleton block h-4 w-40" /><span class="skeleton block h-3 w-56 max-w-full" /></div>
      <span class="skeleton hidden h-6 w-20 rounded-full sm:block" />
    </div>
  </div>
</template>
