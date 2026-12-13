import { Migration } from '@mikro-orm/migrations'

export class Migration20261213092822 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table "game" ("id" uuid not null default gen_random_uuid(), "creator_pseudo" varchar(255) not null, "creator_token" varchar(255) not null, "is_public" boolean not null default false, "max_players" int not null default 8, "createdAt" timestamptz not null, constraint "game_pkey" primary key ("id"));`)
    this.addSql(`create index "game_creator_pseudo_index" on "game" ("creator_pseudo");`)

    this.addSql(`create table "round" ("id" uuid not null default gen_random_uuid(), "gameId" uuid not null, "order" int not null, "words" text[] not null, "createdAt" timestamptz not null, constraint "round_pkey" primary key ("id"));`)
    this.addSql(`create index "round_gameId_index" on "round" ("gameId");`)

    this.addSql(`create table "game_event" ("id" uuid not null default gen_random_uuid(), "gameId" uuid not null, "roundId" uuid null, "event_type" text check ("event_type" in ('GAME_CREATED', 'GAME_TIMER_SETTINGS', 'GAME_RULES_SETTINGS', 'PLAYER_JOINED', 'PLAYER_LEFT', 'PLAYER_CHOSE_SIDE', 'PLAYER_DESIGNATED_SPY', 'GAME_FINISHED', 'GAME_RESTARTED', 'ROUND_STARTED', 'CLUE_GIVEN', 'GUESS_SUBMITTED', 'STEAL_STARTED', 'CLUE_RESOLVED', 'TURN_PASSED', 'PLAYER_KICKED', 'CHAT_MESSAGE')) not null, "payload" jsonb not null, "triggered_by" varchar(255) null, "createdAt" timestamptz not null, constraint "game_event_pkey" primary key ("id"));`)
    this.addSql(`create index "game_event_gameId_index" on "game_event" ("gameId");`)
    this.addSql(`create index "game_event_roundId_index" on "game_event" ("roundId");`)

    this.addSql(`create table "word_category" ("id" uuid not null default gen_random_uuid(), "slug" varchar(255) not null, "name" varchar(255) not null, constraint "word_category_pkey" primary key ("id"));`)
    this.addSql(`alter table "word_category" add constraint "word_category_slug_unique" unique ("slug");`)

    this.addSql(`create table "word" ("id" uuid not null default gen_random_uuid(), "label" varchar(255) not null, "category_id" uuid not null, constraint "word_pkey" primary key ("id"));`)
    this.addSql(`alter table "word" add constraint "word_category_id_label_unique" unique ("category_id", "label");`)

    this.addSql(`alter table "round" add constraint "round_gameId_foreign" foreign key ("gameId") references "game" ("id") on update cascade;`)

    this.addSql(`alter table "game_event" add constraint "game_event_gameId_foreign" foreign key ("gameId") references "game" ("id") on update cascade;`)
    this.addSql(`alter table "game_event" add constraint "game_event_roundId_foreign" foreign key ("roundId") references "round" ("id") on update cascade on delete set null;`)

    this.addSql(`alter table "word" add constraint "word_category_id_foreign" foreign key ("category_id") references "word_category" ("id") on update cascade;`)
  }
}
