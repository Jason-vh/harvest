<script setup lang="ts">
defineProps<{ n: number }>()
const dots = [[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]]
</script>
<template>
  <span class="die" :aria-label="n + ' pips'">
    <i v-for="d of dots[n-1]" :key="d" :style="{ gridArea: Math.floor(d/3)+1 + '/' + (d%3+1) }"/>
  </span>
</template>
<style scoped>
.die {display:inline-grid;grid-template:repeat(3,1fr)/repeat(3,1fr);width:60px;aspect-ratio:1;place-items:center;background:linear-gradient(145deg,#fa6049,#cc3021);border-radius:22%;padding:7px;box-shadow:inset 0 2px 2px #fff7,0 5px 0 #a1281b,0 7px 7px #70372436;transform:rotate(-10deg)}
.die+.die{background:linear-gradient(145deg,#ffdc60,#f9af20);box-shadow:inset 0 2px 2px #fff8,0 5px 0 #cd7916,0 7px 7px #70372436;transform:rotate(9deg)}
i{width:65%;aspect-ratio:1;border-radius:50%;background:#fff9eb;box-shadow:0 -1px 2px #611709ad}
.die+.die i {background:#493419;box-shadow:0 1px 1px #fff9,inset 0 1px 2px #281709}
</style>
