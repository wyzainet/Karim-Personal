import type { ComponentType } from 'react'

/** The screens one game adds. Each reads its data with useTv()/usePhone(); the frame around it is shared. */
export interface GamePhone { Phone: ComponentType }
export interface GameTv { Tv: ComponentType }
/**
 * Three steps that explain the game. The TV plays them one after another while the host talks; phones show all three as small pictures.
 * Scene is a square SVG, viewBox 0 0 400 400, see-through background, composed for a round window (a circle of radius 175 around the middle).
 * play=false must show the finished picture, without movement.
 */
export interface GameTutorial { steps: { text: string; Scene: ComponentType<{ play: boolean }> }[] }
