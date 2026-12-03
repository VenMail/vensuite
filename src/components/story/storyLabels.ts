import type { StoryAnimationPresetName, StoryAnimationTrigger, StoryBlockType } from '@/types/story';
import type { AnimationCategory } from '@/composables/useStoryAnimations';

export const storyPresetKeys: Record<StoryAnimationPresetName, string> = {
  fadeIn: 'StoryEditor.fade_in', fadeOut: 'StoryEditor.fade_out', slideUp: 'StoryEditor.slide_up',
  slideDown: 'StoryEditor.slide_down', slideLeft: 'StoryEditor.slide_left', slideRight: 'StoryEditor.slide_right',
  zoomIn: 'StoryEditor.zoom_in', zoomOut: 'StoryEditor.zoom_out', rotateIn: 'StoryEditor.rotate_in',
  flipX: 'StoryEditor.flip_x', flipY: 'StoryEditor.flip_y', bounceIn: 'StoryEditor.bounce_in',
  blurIn: 'StoryEditor.blur_in', parallax: 'StoryEditor.parallax', typewriter: 'StoryEditor.typewriter',
  countUp: 'StoryEditor.count_up', staggerChildren: 'StoryEditor.stagger_children',
  none: 'DocsToolbarExtra.none', custom: 'DocsToolbarExtra.custom',
};
export const storyTriggerKeys: Record<StoryAnimationTrigger, string> = {
  'on-enter': 'StoryEditor.on_enter', 'on-click': 'StoryEditor.on_click', 'on-load': 'StoryEditor.on_load',
  'after-previous': 'StoryEditor.after_previous', 'with-previous': 'StoryEditor.with_previous',
};
export const storyCategoryKeys: Record<AnimationCategory, string> = {
  entrance: 'Avnac.animation_entry', exit: 'Avnac.animation_exit', emphasis: 'Avnac.animation_emphasis', motion: 'StoryEditor.motion',
};
export const storyBlockKeys: Record<StoryBlockType, string> = {
  text: 'Commons.text.text', heading: 'StoryEditor.heading', image: 'SlidesToolbar.image',
  video: 'StoryEditor.video', embed: 'StoryEditor.embed', shape: 'StoryEditor.shape', chart: 'InterfaceLabels.chart',
  code: 'StoryEditor.code', quote: 'Avnac.app_quote', divider: 'StoryEditor.divider', callout: 'StoryEditor.callout',
  stat: 'StoryEditor.stat', icon: 'StoryEditor.icon', spacer: 'StoryEditor.spacer', group: 'StoryEditor.group',
};
