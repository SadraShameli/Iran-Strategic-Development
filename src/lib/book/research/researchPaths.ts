const RESEARCH_DIRECTORY = 'content/research';

const MARKDOWN_EXTENSION = '.md';
const MAX_ID_LENGTH = 120;
const ID_SHAPE = /^[a-z]+\/[a-z\d]+(?:-[a-z\d]+)*$/u;

export function hasResearchIdShape(id: string): boolean {
    return id.length <= MAX_ID_LENGTH && ID_SHAPE.test(id);
}

export function researchCitationPath(id: string): string {
    return `${RESEARCH_DIRECTORY}/${id}${MARKDOWN_EXTENSION}`;
}
