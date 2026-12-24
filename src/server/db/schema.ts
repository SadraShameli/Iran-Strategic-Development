import { relations, sql } from 'drizzle-orm';
import {
    bigint,
    boolean,
    index,
    integer,
    jsonb,
    pgTable,
    pgTableCreator,
    text,
    timestamp,
} from 'drizzle-orm/pg-core';

import type { DocumentKind } from '~/lib/book/corpus/enums';
import type { ResearchPart } from '~/lib/book/research/researchIndex';

const createTable = pgTableCreator(
    (name) => `iran_strategic_development_${name}`,
);

export enum RevisionKind {
    Imported = 'imported',
    Saved = 'saved',
    Restored = 'restored',
    Created = 'created',
    Removed = 'removed',
}

export const researchDocuments = createTable('research_document', {
    id: text('id').primaryKey(),
    importedAt: timestamp('imported_at', { withTimezone: true })
        .default(sql`clock_timestamp()`)
        .notNull(),
    kind: text('kind').$type<DocumentKind>().notNull(),
    parts: jsonb('parts').$type<readonly ResearchPart[]>().notNull(),
    position: integer('position').notNull(),
    text: text('text').notNull(),
    title: text('title').notNull(),
    words: integer('words').notNull(),
});

export const bookFiles = createTable('book_file', {
    path: text('path').primaryKey(),
    sha256: text('sha256').notNull(),
    text: text('text').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
        .default(sql`clock_timestamp()`)
        .notNull(),
    updatedBy: text('updated_by'),
});

export const bookRevisions = createTable(
    'book_revision',
    {
        author: text('author').notNull(),
        createdAt: timestamp('created_at', { withTimezone: true })
            .default(sql`clock_timestamp()`)
            .notNull(),
        id: text('id').primaryKey(),
        kind: text('kind').$type<RevisionKind>().notNull(),
        path: text('path').notNull(),
        sha256: text('sha256'),
        text: text('text'),
    },
    (t) => [index('book_revision_path_idx').on(t.path, t.createdAt)],
);

export const user = pgTable('user', {
    createdAt: timestamp('created_at')
        .$defaultFn(() => new Date())
        .notNull(),
    email: text('email').notNull().unique(),
    emailVerified: boolean('email_verified')
        .$defaultFn(() => false)
        .notNull(),
    id: text('id').primaryKey(),
    image: text('image'),
    name: text('name').notNull(),
    updatedAt: timestamp('updated_at')
        .$defaultFn(() => new Date())
        .notNull(),
});

export const session = pgTable(
    'session',
    {
        createdAt: timestamp('created_at').notNull(),
        expiresAt: timestamp('expires_at').notNull(),
        id: text('id').primaryKey(),
        ipAddress: text('ip_address'),
        token: text('token').notNull().unique(),
        updatedAt: timestamp('updated_at').notNull(),
        userAgent: text('user_agent'),
        userId: text('user_id')
            .notNull()
            .references(() => user.id, { onDelete: 'cascade' }),
    },
    (t) => [index('session_user_id_idx').on(t.userId)],
);

export const account = pgTable(
    'account',
    {
        accessToken: text('access_token'),
        accessTokenExpiresAt: timestamp('access_token_expires_at'),
        accountId: text('account_id').notNull(),
        createdAt: timestamp('created_at').notNull(),
        id: text('id').primaryKey(),
        idToken: text('id_token'),
        password: text('password'),
        providerId: text('provider_id').notNull(),
        refreshToken: text('refresh_token'),
        refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
        scope: text('scope'),
        updatedAt: timestamp('updated_at').notNull(),
        userId: text('user_id')
            .notNull()
            .references(() => user.id, { onDelete: 'cascade' }),
    },
    (t) => [index('account_user_id_idx').on(t.userId)],
);

export const verification = pgTable(
    'verification',
    {
        createdAt: timestamp('created_at')
            .$defaultFn(() => new Date())
            .notNull(),
        expiresAt: timestamp('expires_at').notNull(),
        id: text('id').primaryKey(),
        identifier: text('identifier').notNull(),
        updatedAt: timestamp('updated_at')
            .$defaultFn(() => new Date())
            .notNull(),
        value: text('value').notNull(),
    },
    (t) => [index('verification_identifier_idx').on(t.identifier)],
);

export const rateLimit = pgTable('rate_limit', {
    count: integer('count').notNull(),
    id: text('id').primaryKey(),
    key: text('key').notNull().unique(),
    lastRequest: bigint('last_request', { mode: 'number' }).notNull(),
});

export const userRelations = relations(user, ({ many }) => ({
    account: many(account),
    session: many(session),
}));

export const accountRelations = relations(account, ({ one }) => ({
    user: one(user, { fields: [account.userId], references: [user.id] }),
}));

export const sessionRelations = relations(session, ({ one }) => ({
    user: one(user, { fields: [session.userId], references: [user.id] }),
}));
