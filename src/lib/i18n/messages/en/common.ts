import { problemMessages } from '~/lib/i18n/messages/en/problem';

export const commonMessages = {
    close: 'Close',
    entry: {
        chapterNumber: 'Chapter {number}',
        note: 'Note',
        partNumber: 'Part {number}',
        planned: 'Planned',
    },
    failure: {
        broken: 'Something went wrong on the website. Try again in a moment. If it keeps happening, tell the administrator.',
        details: 'Details',
        notLoaded: 'This could not be loaded',
        offline:
            'The website could not be reached. Check your internet connection and try again.',
        otherMember:
            'Another member has logged in with this browser, so nothing was changed. The member who opened this page can log in again, then try again here.',
        refused:
            'The website did not accept this. Try again. If it keeps happening, tell the administrator.',
        signedOut: 'Your login has ended. Log in again, then try again here.',
        textsSafe: 'Your texts are safe; nothing is lost.',
        tooLong: 'This text is too long. Make it shorter and try again.',
    },
    format: {
        dateTime: '{date}, {time}',
        hoursAgo:
            '{count, plural, one {{value} hour ago} other {{value} hours ago}}',
        justNow: 'just now',
        minutesAgo: '{value} min ago',
        page: 'p. {page}',
        pages: 'pp. {range}',
        percent: '{value}%',
        percentBelow: 'less than {value}%',
        range: '{start} to {end}',
        secondsAgo: '{value} sec ago',
    },
    language: 'Language',
    loading: 'Loading',
    missingPart: {
        hint: 'Part of this page did not arrive, so some buttons may not work. Reload the page to try again.',
        reload: 'Reload',
    },
    notifications: 'Notifications',
    opening: 'The page is opening',
    problem: problemMessages,
    sidebar: {
        description: 'Pages of the workspace and the outline of the book.',
        title: 'Sidebar',
        toggle: 'Show or hide the sidebar',
    },
    site: {
        description:
            'A national plan for reforming Iran’s education system, being written as one book.',
        name: 'Iran Strategic Development',
        reform: 'Education Reform',
        share: 'A map of Iran made of connected points, with the name Iran Strategic Development',
    },
    theme: {
        dark: 'Dark',
        light: 'Light',
        system: 'System',
    },
};
