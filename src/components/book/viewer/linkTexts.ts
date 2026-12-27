interface TreeLeaf {
    readonly id: string;
    readonly type: string;
}

interface TreeNode {
    readonly children: readonly TreePart[];
    readonly role: string;
}

type TreePart = TreeLeaf | TreeNode;

export function linkTexts(part: TreePart): Map<string, readonly string[]> {
    if (!('children' in part)) return new Map();
    if (part.role === 'Link') {
        const texts = idsIn(part, 'content');
        return new Map(idsIn(part, 'annotation').map((id) => [id, texts]));
    }
    return new Map(part.children.flatMap((child) => [...linkTexts(child)]));
}

function idsIn(part: TreePart, type: string): string[] {
    if ('children' in part) {
        return part.children.flatMap((child) => idsIn(child, type));
    }
    return part.type === type ? [part.id] : [];
}
