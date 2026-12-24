'use client';

import {
    createContext,
    type ReactNode,
    use,
    useState,
    useSyncExternalStore,
} from 'react';

import { type StorySnapshot, StoryState } from '~/components/front/StoryState';

const StoryContext = createContext<null | StoryState>(null);

export function StoryProvider({ children }: Readonly<{ children: ReactNode }>) {
    const [story] = useState(() => new StoryState());
    return <StoryContext value={story}>{children}</StoryContext>;
}

export function useStory(): StoryState {
    const story = use(StoryContext);
    if (!story) throw new Error('This part needs a StoryProvider around it.');
    return story;
}

export function useStoryValue<Value extends boolean | number | string>(
    select: (snapshot: StorySnapshot) => Value,
): Value {
    const story = useStory();
    const read = () => select(story.current);
    return useSyncExternalStore(story.subscribe, read, read);
}
