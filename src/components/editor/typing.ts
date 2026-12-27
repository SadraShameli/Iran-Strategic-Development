import type { Extension } from '@codemirror/state';

import { EditorView } from '@codemirror/view';

export const typing: Extension = EditorView.domEventHandlers({
    beforeinput: (event, view) => {
        const { contentDOM, state } = view;
        if (
            event.inputType !== 'insertText' ||
            event.data === null ||
            !event.cancelable ||
            event.isComposing ||
            view.compositionStarted ||
            state.readOnly ||
            hasEditContext(contentDOM) ||
            (state.selection.main.empty && isReplacing(event))
        ) {
            return false;
        }
        view.dispatch(state.replaceSelection(event.data), {
            scrollIntoView: true,
            userEvent: 'input.type',
        });
        return true;
    },
});

function hasEditContext(content: HTMLElement): boolean {
    return 'editContext' in content && content.editContext !== null;
}

function isReplacing(event: InputEvent): boolean {
    return event.getTargetRanges().some(({ collapsed }) => !collapsed);
}
