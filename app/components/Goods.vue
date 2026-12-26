<script setup lang="ts">
import type { Resource } from '../../shared/harvest'
defineProps<{ resource: Resource }>()
</script>
<template>
<svg viewBox="0 0 32 32" :class="resource" aria-hidden="true">
  <g v-if="resource==='Brick'" stroke="#a23f23" stroke-linejoin="round">
    <g v-for="i in 2" :key="i" :transform="'translate(0 '+(i-1)*-9+')'">
      <path fill="#df6130" d="M2 18 20 13 30 16 30 23 12 29 2 25Z"/>
      <path fill="#ff995c" d="M2 18 20 13 30 16 12 22Z"/>
      <path fill="#b94221" d="M2 18 12 22 12 29 2 25Z"/>
    </g>
  </g>
  <g v-else-if="resource==='Wheat'" transform="rotate(35 16 16)" fill="#f9b616" stroke="#ae670b" stroke-width="1.1">
    <path stroke-width="2" d="M16 35V5"/><path d="M16 10Q10 6 16 -2Q22 6 16 10Z"/>
    <g v-for="i in 3" :key="i" :transform="'translate(0 '+(i-1)*6+')'">
      <path d="M16 14Q8 14 8 5Q16 7 16 14Z"/><path d="M16 14Q24 14 24 5Q16 7 16 14Z"/>
    </g>
  </g>
  <g v-else-if="resource==='Ore'" stroke="#454958" stroke-linejoin="round">
    <path fill="#7b8193" d="M2 23 7 8 19 3 27 10 30 24 16 29Z"/>
    <path fill="#b7bfce" d="M7 8 19 3 27 10 14 15Z"/><path fill="#555d72" d="M14 15 27 10 30 24 16 29Z"/>
  </g>
  <g v-else-if="resource==='Wood'" stroke="#62391f">
    <g v-for="[x,y] in [[0,10],[7,14],[3,4]]" :key="x" :transform="'translate('+x+' '+y+')'">
      <path d="M3 7 18 0Q26 0 24 9L8 16Z" fill="#935122"/><circle cx="6" cy="11" r="5" fill="#eeba75"/>
    </g>
  </g>
  <g v-else stroke="#4d493c" stroke-width="1.5">
    <path stroke-width="3" d="M10 19V28M21 19V28"/>
    <path fill="#fffaf1" d="M8 9Q9 2 16 6Q21 3 24 9Q33 11 27 18Q27 24 20 22Q15 27 10 22Q2 23 4 17Q-1 11 8 9Z"/>
    <ellipse fill="#4d493c" cx="25" cy="16" rx="5" ry="6"/><circle fill="white" cy="15" cx="26" r="1.5"/>
  </g>
</svg>
</template>
