const later = setTimeout;
const tell = document.dispatchEvent.bind(document);
let told = placeOfSelection();
let telling: Event | null = null;

document.dispatchEvent = (event) => {
    if (event === telling || event.type !== 'selectionchange') {
        return tell(event);
    }
    later(() => {
        const place = placeOfSelection();
        if (place.every((part, index) => part === told[index])) return;
        told = place;
        telling = event;
        tell(event);
    });
    return true;
};

function placeOfSelection(): readonly unknown[] {
    const selection = document.getSelection();
    return [
        selection?.anchorNode,
        selection?.anchorOffset,
        selection?.focusNode,
        selection?.focusOffset,
    ];
}
