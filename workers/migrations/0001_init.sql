-- 非遗多模态语料库 · D1 (SQLite) schema

DROP TABLE IF EXISTS media_asset;
DROP TABLE IF EXISTS heritage_item;
DROP TABLE IF EXISTS category;
DROP TABLE IF EXISTS api_key;

CREATE TABLE category (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    name    TEXT NOT NULL UNIQUE
);

CREATE TABLE heritage_item (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    name         TEXT NOT NULL,
    category_id  INTEGER NOT NULL REFERENCES category(id),
    level        TEXT NOT NULL DEFAULT 'other',
    region       TEXT NOT NULL DEFAULT '',
    declare_year INTEGER,
    summary      TEXT NOT NULL DEFAULT '',
    description  TEXT NOT NULL DEFAULT '',
    status       TEXT NOT NULL DEFAULT 'published'
);
CREATE INDEX idx_item_category ON heritage_item(category_id);
CREATE INDEX idx_item_status ON heritage_item(status);

CREATE TABLE media_asset (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id          INTEGER NOT NULL REFERENCES heritage_item(id) ON DELETE CASCADE,
    media_type       TEXT NOT NULL DEFAULT 'text',
    caption          TEXT NOT NULL DEFAULT '',
    transcript       TEXT NOT NULL DEFAULT '',
    source           TEXT NOT NULL DEFAULT '',
    copyright_holder TEXT NOT NULL DEFAULT '',
    license_type     TEXT NOT NULL DEFAULT 'unknown',
    consent_status   TEXT NOT NULL DEFAULT 'pending'
);
CREATE INDEX idx_asset_item ON media_asset(item_id);

CREATE TABLE api_key (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    name      TEXT NOT NULL,
    key       TEXT NOT NULL UNIQUE,
    tier      TEXT NOT NULL DEFAULT 'basic',
    is_active INTEGER NOT NULL DEFAULT 1
);
