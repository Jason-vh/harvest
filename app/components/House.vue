<script setup lang="ts">
defineProps<{ player: string, city?: boolean }>()
</script>
<template>
  <svg viewBox="0 0 38 34" :class="player" aria-hidden="true">
    <g fill="currentColor" stroke="#2c1d174d" stroke-linejoin="round" stroke-width="1">
      <path d="M3 16 12 5 26 2 35 12 35 26 20 31 3 28Z"/>
      <path d="M3 16 12 5 21 15 21 31 3 28Z" fill="#fff" fill-opacity=".09"/>
      <path d="M12 5 26 2 35 12 21 15Z" fill="#fff" fill-opacity=".35"/>
      <path d="M21 15 35 12 35 26 21 31Z" fill="#000" fill-opacity=".23"/>
      <g v-if="city">
        <path d="M15 20 26 17 37 19 37 29 26 33 15 31Z"/>
        <path d="M15 20 26 17 37 19 26 22Z" fill="#fff" fill-opacity=".35"/>
        <path d="M26 22 37 19 37 29 26 33Z" fill="#000" fill-opacity=".23"/>
      </g>
    </g>
  </svg>
</template>
