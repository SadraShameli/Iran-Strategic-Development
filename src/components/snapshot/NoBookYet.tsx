'use client';

import { BookPlusIcon, PlusIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import {
    EntryField,
    EntryWindow,
    useEntryEdit,
} from '~/components/editor/EntryWindow';
import { TranslationFields } from '~/components/editor/TranslationFields';
import { SnapshotStatus } from '~/components/snapshot/SnapshotClient';
import { SnapshotEmptyState } from '~/components/snapshot/SnapshotEmptyState';
import { Button } from '~/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '~/components/ui/empty';
import { useBookEdits } from '~/hooks/useBookEdits';
import { useReturnFocus } from '~/hooks/useReturnFocus';
import { useSnapshot } from '~/hooks/useSnapshot';
import { givenTranslations, type Translations } from '~/lib/book/translations';

export function NoBookYet() {
    const t = useTranslations('snapshot.newBook');
    const { isBuilding } = useSnapshot();
    if (isBuilding) {
        return <SnapshotEmptyState status={SnapshotStatus.Missing} />;
    }
    return (
        <Empty>
            <EmptyHeader>
                <EmptyMedia variant="icon">
                    <BookPlusIcon />
                </EmptyMedia>
                <EmptyTitle>{t('title')}</EmptyTitle>
                <EmptyDescription>{t('hint')}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
                <StartBook />
            </EmptyContent>
        </Empty>
    );
}

function StartBook() {
    const t = useTranslations('snapshot.newBook');
    const { remember, restore } = useReturnFocus();
    const [isOpen, setIsOpen] = useState(false);
    return (
        <>
            <Button
                onClick={({ currentTarget }) => {
                    remember(currentTarget);
                    setIsOpen(true);
                }}
            >
                <PlusIcon />
                {t('start')}
            </Button>
            {isOpen ? (
                <StartBookWindow
                    onClose={() => {
                        setIsOpen(false);
                    }}
                    onCloseAutoFocus={restore}
                />
            ) : null}
        </>
    );
}

function StartBookWindow({
    onClose,
    onCloseAutoFocus,
}: Readonly<{
    onClose: () => void;
    onCloseAutoFocus: (event: Event) => void;
}>) {
    const t = useTranslations('snapshot.newBook');
    const editor = useTranslations('editor');
    const { startBook } = useBookEdits();
    const edit = useEntryEdit(onClose);
    const [title, setTitle] = useState('');
    const [titles, setTitles] = useState<Translations>({});
    const [chapter, setChapter] = useState('');
    const [chapterTitles, setChapterTitles] = useState<Translations>({});
    const [isAsked, setIsAsked] = useState(false);
    const titleRef = useRef<HTMLInputElement>(null);
    const chapterRef = useRef<HTMLInputElement>(null);
    const names = {
        chapter: chapter.trim(),
        chapterTitles: givenTranslations(chapterTitles),
        title: title.trim(),
        titles: givenTranslations(titles),
    };
    const errorOf = (name: string) =>
        isAsked && name === '' ? editor('entry.titleNeeded') : null;

    const submit = () => {
        setIsAsked(true);
        if (names.title === '') {
            titleRef.current?.focus();
            return;
        }
        if (names.chapter === '') {
            chapterRef.current?.focus();
            return;
        }
        void edit.send(() => startBook(names));
    };

    return (
        <EntryWindow
            description={t('dialogHint')}
            edit={edit}
            firstField={titleRef}
            isTyped={Object.values(names).some(
                (name) => name !== undefined && name !== '',
            )}
            onClose={onClose}
            onCloseAutoFocus={onCloseAutoFocus}
            onSubmit={submit}
            submitLabel={t('submit')}
            title={t('dialogTitle')}
        >
            <EntryField
                error={errorOf(names.title)}
                label={t('bookTitle')}
                onValueChange={setTitle}
                ref={titleRef}
                value={title}
            />
            <TranslationFields
                label={editor('entry.translations.title')}
                onChange={setTitles}
                translations={titles}
            />
            <EntryField
                error={errorOf(names.chapter)}
                label={t('chapterTitle')}
                onValueChange={setChapter}
                ref={chapterRef}
                value={chapter}
            />
            <TranslationFields
                hint={editor('entry.translations.hint')}
                label={editor('entry.translations.title')}
                onChange={setChapterTitles}
                translations={chapterTitles}
            />
        </EntryWindow>
    );
}
