import type { Theme } from './model'

// Gradient stops in reference order, with a shared golden core.
export const plumPalettes = {
  'soft-dawn': {
    openness: 0.81,
    wood: ['#ffe4b2', '#97665a', '#503149'],
    leaf: ['#bddbb9', '#689f8c', '#365f60', '#284356'],
    silk: ['#fff5ec', '#ffd5dc', '#e788a0', '#a14469'],
    blue: ['#fff8f6', '#f5b0c7', '#bd6f97'],
  },
  'quiet-sage': {
    openness: 1,
    wood: ['#dfc286', '#835437', '#402f27'],
    leaf: ['#bbd293', '#7fa964', '#41705a', '#1d5348'],
    silk: ['#fffff5', '#fffef9', '#f6e9cc', '#d3a057'],
    blue: ['#ffffff', '#fff4d4', '#cdb899'],
  },
  'amber-dusk': {
    openness: 0.91,
    wood: ['#fff0ad', '#b76c36', '#57263d'],
    leaf: ['#eebe65', '#b6773b', '#785041', '#502d3a'],
    silk: ['#fff4b3', '#ffca77', '#f78649', '#a93e30'],
    blue: ['#ffe5b8', '#ffbc7f', '#c65837'],
  },
  'lunar-stillness': {
    openness: 0.86,
    wood: ['#ffcd95', '#9d6663', '#593b55'],
    leaf: ['#abc7de', '#5982aa', '#314b72', '#1d2e4d'],
    silk: ['#fff3ea', '#e2d5ea', '#b08ba3', '#865970'],
    blue: ['#f8e4f6', '#b0b2df', '#66507b'],
  },
} as const satisfies Record<
  Theme,
  { openness: number; wood: Three; leaf: Four; silk: Four; blue: Three }
>
type Three = readonly [string, string, string]
type Four = readonly [...Three, string]
