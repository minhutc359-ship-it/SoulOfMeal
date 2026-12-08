import { ENCOUNTERS } from './content.ts';
import type { Encounter, EnemyKind, Point } from './content.ts';
import type { StoryRegion } from './story-content.ts';

export const CAMPAIGN_RULES = 5;
type CampaignRegion = 'forest' | StoryRegion;
type Placement = Point & { kind: EnemyKind };
type Campaign = { waves: Placement[][]; pressure: number };

const melee = (x: number, y: number): Placement => ({ kind: 'mushroom', x, y });
const ranged = (x: number, y: number): Placement => ({ kind: 'pepper', x, y });
const boss = (x: number, y: number): Placement => ({ kind: 'boss', x, y });

// Formation coordinates are authored for the shared arena cover and lanes.
const campaign = {
  forest: { pressure: 0, waves: [
    [melee(288, 141), melee(309, 210), ranged(400, 181)],
    [melee(119, 111), melee(283, 132), ranged(391, 217), melee(344, 224)],
    [boss(360, 148), melee(276, 215), ranged(410, 218)],
  ] },
  caldera: { pressure: 1, waves: [
    [ranged(350, 155), melee(261, 128), melee(280, 213), ranged(416, 215)],
    [melee(102, 111), melee(268, 134), melee(287, 216), ranged(394, 129), ranged(419, 218)],
    [boss(356, 155), melee(268, 132), melee(272, 205), ranged(410, 215)],
  ] },
  river: { pressure: 2, waves: [
    [melee(265, 129), melee(295, 219), ranged(364, 123), ranged(405, 217)],
    [ranged(82, 119), melee(257, 136), melee(276, 204), ranged(397, 124), melee(363, 221)],
    [boss(350, 151), ranged(92, 222), melee(279, 126), ranged(415, 221)],
  ] },
  snow: { pressure: 3, waves: [
    [melee(267, 146), melee(296, 217), melee(379, 179), ranged(423, 127)],
    [melee(83, 122), melee(119, 219), melee(257, 133), melee(282, 215), ranged(393, 120), ranged(420, 221)],
    [boss(358, 187), melee(266, 129), melee(283, 214), ranged(416, 124)],
  ] },
  storm: { pressure: 4, waves: [
    [ranged(274, 127), melee(281, 207), ranged(371, 123), ranged(415, 216), melee(105, 115)],
    [ranged(80, 214), melee(122, 115), melee(273, 135), ranged(380, 127), melee(302, 213), ranged(426, 218)],
    [boss(351, 160), melee(121, 121), melee(270, 209), ranged(409, 127), ranged(426, 218)],
  ] },
  eclipse: { pressure: 5, waves: [
    [melee(78, 123), melee(117, 223), melee(271, 132), ranged(372, 125), ranged(423, 205)],
    [melee(78, 216), melee(117, 112), melee(263, 134), melee(292, 213), ranged(382, 124), ranged(427, 220)],
    [boss(360, 181), melee(97, 131), melee(259, 127), ranged(410, 126), ranged(421, 221)],
  ] },
  ruins: { pressure: 6, waves: [
    [melee(97, 113), melee(256, 134), melee(289, 215), ranged(375, 125), ranged(424, 209)],
    [ranged(77, 127), melee(111, 212), melee(252, 130), melee(271, 214), melee(318, 152), ranged(391, 126), ranged(427, 220)],
    [boss(359, 151), melee(103, 218), melee(251, 125), melee(280, 211), ranged(411, 126), ranged(425, 221)],
  ] },
} satisfies Record<CampaignRegion, Campaign>;

export function isCampaignRegion(encounter: Encounter): encounter is CampaignRegion {
  return Object.hasOwn(campaign, encounter);
}

export function encounterFormation(encounter: Encounter, rules: number): { waves: Placement[][]; pressure?: number } {
  return rules === CAMPAIGN_RULES && isCampaignRegion(encounter) ? campaign[encounter] : { waves: ENCOUNTERS[encounter] };
}
