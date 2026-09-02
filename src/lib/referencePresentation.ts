import type {
  EvidenceArea,
  EvidenceClassification,
  EvidenceType,
  ProjectType,
} from '@project-spec';

export interface ReferenceAreaOption {
  value: EvidenceArea;
  label: string;
}

export interface ReferenceClassificationOption {
  value: EvidenceClassification;
  label: string;
}

const WEBSITE_AREAS: ReferenceAreaOption[] = [
  { value: 'COMPOSITION', label: 'Overall look' },
  { value: 'LAYOUT', label: 'Layout' },
  { value: 'COLOUR', label: 'Colours' },
  { value: 'TYPOGRAPHY', label: 'Fonts / text' },
  { value: 'SPACING', label: 'Spacing' },
  { value: 'NAVIGATION', label: 'Navigation' },
  { value: 'COMPONENT_STYLE', label: 'Buttons & controls' },
  { value: 'IMAGERY', label: 'Images' },
  { value: 'MOTION', label: 'Animation / movement' },
  { value: 'OTHER', label: 'Something else' },
];

const GAME_AREAS: ReferenceAreaOption[] = [
  ...WEBSITE_AREAS,
  { value: 'GAMEPLAY', label: 'Gameplay' },
  { value: 'CAMERA', label: 'Camera' },
  { value: 'HUD', label: 'HUD' },
  { value: 'ANIMATION', label: 'Animation' },
];

const MOBILE_AREAS: ReferenceAreaOption[] = [
  { value: 'COMPOSITION', label: 'Overall look' },
  { value: 'LAYOUT', label: 'Screen layout' },
  { value: 'COLOUR', label: 'Colours' },
  { value: 'TYPOGRAPHY', label: 'Fonts / text' },
  { value: 'SPACING', label: 'Spacing' },
  { value: 'COMPONENT_STYLE', label: 'Buttons & controls' },
  { value: 'IMAGERY', label: 'Images' },
  { value: 'MOTION', label: 'Animation / movement' },
  { value: 'OTHER', label: 'Something else' },
];

export const REFERENCE_CLASSIFICATION_OPTIONS: ReferenceClassificationOption[] = [
  { value: 'MUST_MATCH_CHARACTER', label: 'I want something very close to this' },
  { value: 'LIKE', label: 'Strong preference' },
  { value: 'INSPIRATION_ONLY', label: 'Inspiration only' },
  { value: 'DISLIKE', label: 'Avoid this' },
  { value: 'DO_NOT_COPY', label: 'Do not copy this' },
  { value: 'REFERENCE', label: 'Use this as context' },
];

export function referenceAreaOptions(
  profile: ProjectType,
  type?: EvidenceType
): ReferenceAreaOption[] {
  const areas =
    profile === 'GAME' ? GAME_AREAS : profile === 'MOBILE_APP' ? MOBILE_AREAS : WEBSITE_AREAS;
  if (type === 'TEXT_STATEMENT') {
    return areas.filter((area) => area.value === 'COLOUR' || area.value === 'OTHER');
  }
  return areas;
}

export function friendlyEvidenceType(type: EvidenceType): string {
  const labels: Record<EvidenceType, string> = {
    IMAGE: 'Screenshot or image',
    SCREENSHOT: 'Screenshot',
    URL: 'Website',
    DOCUMENT: 'Document',
    SKETCH: 'Sketch',
    ARTWORK: 'Artwork',
    TEXT_STATEMENT: 'Colour palette',
    ASSET: 'Asset',
  };
  return labels[type];
}
