-- Keystorm — reviewed text corpus, deterministic daily text, server text picker.
--
-- The client never invents a competitive text. Daily runs use the same text for
-- every player in a language on a given date; other modes ask the server for a
-- text from the published pool.

create table if not exists public.texts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  lang text not null check (lang in ('en', 'ar', 'fr', 'arabizi', 'es', 'zgh')),
  dir text not null default 'ltr' check (dir in ('ltr', 'rtl')),
  title text not null check (char_length(title) > 0),
  category text not null check (category in ('common', 'prose', 'code', 'science', 'history', 'quotes')),
  tags text[] not null default '{}',
  difficulty integer not null default 1 check (difficulty between 1 and 5),
  content text not null check (char_length(content) > 0),
  chars integer generated always as (char_length(content)) stored,
  source_name text,
  source_url text,
  author text,
  license text not null default 'original',
  summary text,
  takeaways jsonb not null default '[]'::jsonb check (jsonb_typeof(takeaways) = 'array'),
  glossary jsonb not null default '[]'::jsonb check (jsonb_typeof(glossary) = 'array'),
  code_lang text,
  code_notes text,
  status text not null default 'published' check (status in ('draft', 'review', 'published')),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists texts_pool_idx
  on public.texts (status, lang, category, difficulty);
create index if not exists texts_tags_idx
  on public.texts using gin (tags);

create table if not exists public.daily_texts (
  date date not null,
  lang text not null check (lang in ('en', 'ar', 'fr', 'arabizi', 'es', 'zgh')),
  text_id uuid not null references public.texts(id) on delete cascade,
  primary key (date, lang)
);

alter table public.texts enable row level security;
alter table public.daily_texts enable row level security;

drop policy if exists "Published texts are readable by everyone" on public.texts;
create policy "Published texts are readable by everyone"
  on public.texts for select to anon, authenticated
  using (status = 'published');

grant select on public.texts to anon, authenticated;
revoke all on public.daily_texts from anon, authenticated;

insert into public.texts
  (slug, lang, dir, title, category, tags, difficulty, content, source_name, source_url, author, license, summary, takeaways, glossary, code_lang, code_notes, status)
values
  (
    'home-row-drill', 'en', 'ltr', 'Home row warm-up', 'common', array['drill', 'home row'], 1,
    $t$asdf jkl; asdf jkl; the quick brown fox jumps over the lazy dog while the calm typist keeps a steady rhythm.$t$,
    null, null, null, 'original',
    $t$A short warm-up that keeps the hands on the home row and the eyes on the next word.$t$,
    $j$[{"text":"Rest your fingers on the home row before the first key."},{"text":"Accuracy is the habit that makes speed repeatable."}]$j$::jsonb,
    $j$[{"term":"Home row","definition":"The middle row of keys where the fingers rest: a s d f and j k l ;."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'common-words-1', 'en', 'ltr', 'Common words', 'common', array['drill', 'common words'], 1,
    $t$one two three four five six seven eight nine ten. keep your eyes ahead and let your fingers find the next word.$t$,
    null, null, null, 'original',
    $t$A steady drill built from the words that appear most often in English.$t$,
    $j$[{"text":"Look one word ahead instead of at the key you are pressing."},{"text":"A calm rhythm beats a fast burst every time."}]$j$::jsonb,
    $j$[]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'morning-window', 'en', 'ltr', 'The morning window', 'prose', array['prose', 'morning'], 2,
    $t$She opened the window and the morning came in without asking. The room smelled of rain and old paper, and somewhere below a bicycle bell rang twice, as if the day had a small, bright sense of humour.$t$,
    null, null, null, 'original',
    $t$A quiet opening paragraph about a morning arriving without permission.$t$,
    $j$[{"text":"Concrete details such as rain and old paper do more work than abstract adjectives."},{"text":"A small sound can carry the mood of a whole scene."}]$j$::jsonb,
    $j$[{"term":"Prose","definition":"Ordinary written language, as opposed to poetry or code."},{"term":"Humour","definition":"The quality of being funny or amusing."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'quiet-sentence', 'en', 'ltr', 'After the door closes', 'prose', array['prose', 'silence'], 2,
    $t$There is a particular silence that follows a finished sentence, the way a room holds its breath after a door closes. He listened to it, and then he began again, because the page was still there and the light was still good.$t$,
    null, null, null, 'original',
    $t$A paragraph about the silence after finishing a sentence, and the decision to begin again.$t$,
    $j$[{"text":"Personification can make an ordinary room feel alive."},{"text":"Repetition of a simple action can signal persistence."}]$j$::jsonb,
    $j$[{"term":"Personification","definition":"Giving human qualities to a non-human thing, such as a room holding its breath."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'arabic-morning', 'ar', 'rtl', 'صباح هادئ', 'prose', array['prose', 'arabic'], 2,
    $t$لا تنظر إلى يديك. انظر إلى الكلمة التالية، ودع أصابعك تجد طريقها وحدها. السرعة تأتي من الهدوء، والهدوء يأتي من التكرار كل يوم.$t$,
    null, null, null, 'original',
    $t$نص قصير عن الهدوء والتكرار في الكتابة على لوحة المفاتيح.$t$,
    $j$[{"text":"النظر إلى الكلمة التالية أفضل من النظر إلى الأصابع."},{"text":"التكرار اليومي هو ما يصنع السرعة الحقيقية."}]$j$::jsonb,
    $j$[{"term":"الهدوء","definition":"السكينة وعدم التسرع أثناء الكتابة."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'french-keys', 'fr', 'ltr', 'Le clavier', 'prose', array['prose', 'french'], 2,
    $t$le clavier est un terrain de jeu. chaque matin, le monde entier tape le même texte, et chacun découvre enfin où il en est vraiment.$t$,
    null, null, null, 'original',
    $t$Un court paragraphe sur le clavier comme terrain de jeu partagé.$t$,
    $j$[{"text":"La vitesse vient du calme, pas de la précipitation."},{"text":"Le même texte pour tout le monde rend la comparaison juste."}]$j$::jsonb,
    $j$[{"term":"Terrain de jeu","definition":"Un espace où l'on joue et où l'on progresse."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'spanish-keys', 'es', 'ltr', 'El teclado', 'prose', array['prose', 'spanish'], 2,
    $t$el teclado es un campo de juego. cada dia, el mundo entero escribe el mismo texto, y cada uno descubre donde esta de verdad.$t$,
    null, null, null, 'original',
    $t$Un parrafo corto sobre el teclado como campo de juego compartido.$t$,
    $j$[{"text":"La velocidad sigue a la calma."},{"text":"El mismo texto para todos hace que la comparacion sea justa."}]$j$::jsonb,
    $j$[{"term":"Campo de juego","definition":"Un espacio donde se juega y se mejora."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'arabizi-keys', 'arabizi', 'ltr', 'L klavier', 'prose', array['prose', 'arabizi'], 2,
    $t$sbah lkhir! lyouma ghadi nchoufo chkoun li kayktab b zerba. 3endek ghir chi tlatin tanya, 7a9i9a, ma tchoufch f yeddik.$t$,
    null, null, null, 'original',
    $t$Short Arabizi text about typing calmly instead of rushing.$t$,
    $j$[{"text":"Keep your eyes on the next word, not on your hands."},{"text":"Accuracy is the habit that keeps speed honest."}]$j$::jsonb,
    $j$[{"term":"Arabizi","definition":"Arabic written with Latin letters and numbers, common in online chat."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'tamazight-keys', 'zgh', 'ltr', 'Aselkim', 'prose', array['prose', 'tamazight'], 2,
    $t$aselkim d uzeta n wurar. yal ass, amadal merra yettaru adris i kif-kif, w yal yiwen yaf-d anda yella s tidet.$t$,
    null, null, null, 'original',
    $t$A short Tamazight paragraph about the keyboard as a shared field of play.$t$,
    $j$[{"text":"Speed follows calm repetition."},{"text":"The same text for everyone keeps the race fair."}]$j$::jsonb,
    $j$[{"term":"Aselkim","definition":"Keyboard, in Tamazight."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'js-pace', 'en', 'ltr', 'Pace in JavaScript', 'code', array['code', 'javascript'], 3,
    $t$const pace = (correct, seconds) => Math.round(correct / (seconds / 60) / 5); // speed is a result, not a command. Keep the function small, test the edges, and let the type checker catch what your eyes miss at two in the morning.$t$,
    null, null, null, 'original',
    $t$A tiny JavaScript function that turns correct characters and seconds into words per minute.$t$,
    $j$[{"text":"Divide by five because the usual WPM definition counts five characters as one word."},{"text":"Keep the calculation pure so it is easy to test."}]$j$::jsonb,
    $j$[{"term":"Arrow function","definition":"A short JavaScript function syntax using =>."},{"term":"Math.round","definition":"A built-in function that rounds a number to the nearest whole number."}]$j$::jsonb,
    'javascript', $t$Computes net words per minute from correct characters and elapsed seconds.$t$, 'published'
  ),
  (
    'sql-room-list', 'en', 'ltr', 'List recent players', 'code', array['code', 'sql'], 3,
    $t$select id, handle from profiles where role = 'player' order by created_at desc limit 10;$t$,
    null, null, null, 'original',
    $t$A small SQL query that lists the ten newest player profiles.$t$,
    $j$[{"text":"Use order by with limit to get the newest rows."},{"text":"Filter before sorting when the table is large."}]$j$::jsonb,
    $j$[{"term":"select","definition":"The SQL statement that reads rows from a table."},{"term":"limit","definition":"Caps how many rows a query returns."}]$j$::jsonb,
    'sql', $t$Returns the ten most recently created player profiles.$t$, 'published'
  ),
  (
    'light-speed', 'en', 'ltr', 'Light in a vacuum', 'science', array['science', 'physics'], 3,
    $t$Light travels through a vacuum at nearly three hundred thousand kilometres per second. When it passes through glass or water it slows, bends, and separates into colours, which is why a prism can turn a plain beam into a small rainbow on the wall.$t$,
    null, null, null, 'original',
    $t$How light slows and bends when it moves from a vacuum into glass or water.$t$,
    $j$[{"text":"Light is fastest in a vacuum."},{"text":"A prism separates white light into colours because each colour bends by a different amount."}]$j$::jsonb,
    $j$[{"term":"Vacuum","definition":"A space with no matter in it."},{"term":"Prism","definition":"A shaped piece of glass that bends and separates light."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'hand-keystrokes', 'en', 'ltr', 'Hands and keystrokes', 'science', array['science', 'typing'], 3,
    $t$The human hand can produce more than five keystrokes per second, but the brain plans each movement before it happens. Practice does not make the fingers faster so much as it removes the small hesitation between deciding and doing.$t$,
    null, null, null, 'original',
    $t$Why typing practice is really about removing hesitation, not just moving faster.$t$,
    $j$[{"text":"The brain plans a movement before the hand makes it."},{"text":"Practice reduces the gap between deciding and doing."}]$j$::jsonb,
    $j$[{"term":"Keystroke","definition":"One press of a key on a keyboard."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'typewriter-clatter', 'en', 'ltr', 'The typewriter room', 'history', array['history', 'technology'], 3,
    $t$The first mechanical typewriters were slow, loud, and stubborn, yet they changed the shape of ordinary work. Offices filled with the clatter of keys, and the rhythm of the room became a kind of shared clock for everyone inside it.$t$,
    null, null, null, 'original',
    $t$How early mechanical typewriters changed office work and the sound of the room.$t$,
    $j$[{"text":"Technology can change the rhythm of a workplace, not just its output."},{"text":"Early machines were imperfect but still transformative."}]$j$::jsonb,
    $j$[{"term":"Typewriter","definition":"A machine that prints characters by striking keys onto paper."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'scribes-candles', 'en', 'ltr', 'Scribes by candlelight', 'history', array['history', 'writing'], 3,
    $t$Long before keyboards, scribes copied books by hand in rooms lit by candles. A single mistake could take an hour to repair, so they worked slowly and carefully, valuing the clean line over the hurried page.$t$,
    null, null, null, 'original',
    $t$Why hand-copying books encouraged patience and clean lines.$t$,
    $j$[{"text":"Slow work can be careful work."},{"text":"The cost of a mistake shapes how a craft is practised."}]$j$::jsonb,
    $j$[{"term":"Scribe","definition":"A person who copied documents by hand before printing."}]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'journey-thousand', 'en', 'ltr', 'A single step', 'quotes', array['quote', 'perseverance'], 2,
    $t$The journey of a thousand miles begins with a single step. A race of a thousand words begins with a single key, and the next one matters more than the last.$t$,
    null, null, null, 'original',
    $t$A short reflection on how large tasks begin with one small action.$t$,
    $j$[{"text":"Start with the next small action."},{"text":"The next key matters more than the last one."}]$j$::jsonb,
    $j$[]$j$::jsonb,
    null, null, 'published'
  ),
  (
    'repeatedly-do', 'en', 'ltr', 'Habit and excellence', 'quotes', array['quote', 'habit'], 2,
    $t$We are what we repeatedly do. Excellence, then, is not an act but a habit, built one small, deliberate repetition at a time until it feels like second nature.$t$,
    null, null, null, 'original',
    $t$A short reflection on excellence as a habit built through repetition.$t$,
    $j$[{"text":"Small repeated actions shape who we become."},{"text":"Deliberate practice turns effort into habit."}]$j$::jsonb,
    $j$[]$j$::jsonb,
    null, null, 'published'
  )
on conflict (slug) do nothing;

create or replace function public.text_payload(t public.texts)
returns jsonb
language sql
stable
as $$
  select jsonb_build_object(
    'id', t.id,
    'slug', t.slug,
    'lang', t.lang,
    'dir', t.dir,
    'title', t.title,
    'category', t.category,
    'difficulty', t.difficulty,
    'content', t.content,
    'chars', t.chars,
    'sourceName', t.source_name,
    'sourceUrl', t.source_url,
    'author', t.author,
    'license', t.license,
    'summary', t.summary,
    'takeaways', coalesce(t.takeaways, '[]'::jsonb),
    'glossary', coalesce(t.glossary, '[]'::jsonb),
    'codeLang', t.code_lang,
    'codeNotes', t.code_notes
  );
$$;

revoke all on function public.text_payload(public.texts) from public, anon, authenticated;

create or replace function public.get_daily_text(
  p_lang text default 'en',
  p_date date default current_date
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_theme text;
  v_text public.texts%rowtype;
begin
  if p_lang is null or p_lang not in ('en', 'ar', 'fr', 'arabizi', 'es', 'zgh') then
    p_lang := 'en';
  end if;

  v_theme := case extract(isodow from p_date)
    when 1 then 'common'
    when 2 then 'prose'
    when 3 then 'code'
    when 4 then 'quotes'
    when 5 then 'common'
    else 'prose'
  end;

  -- A day's text is pinned once chosen, so adding corpus entries later cannot
  -- change the text mid-day.
  select t.* into v_text
  from public.daily_texts d
  join public.texts t on t.id = d.text_id
  where d.date = p_date
    and d.lang = p_lang
    and t.status = 'published';

  if found then
    return public.text_payload(v_text) || jsonb_build_object(
      'date', p_date,
      'theme', v_theme,
      'fallback', v_text.category <> v_theme
    );
  end if;

  select * into v_text
  from public.texts t
  where t.status = 'published'
    and t.lang = p_lang
    and t.category = v_theme
  order by md5(t.id::text || p_date::text)
  limit 1;

  if not found then
    select * into v_text
    from public.texts t
    where t.status = 'published'
      and t.lang = p_lang
    order by md5(t.id::text || p_date::text)
    limit 1;
  end if;

  if not found then
    select * into v_text
    from public.texts t
    where t.status = 'published'
      and t.lang = 'en'
    order by md5(t.id::text || p_date::text)
    limit 1;
  end if;

  if not found then
    raise exception 'No daily text is available';
  end if;

  insert into public.daily_texts (date, lang, text_id)
  values (p_date, p_lang, v_text.id)
  on conflict (date, lang) do update set text_id = excluded.text_id;

  return public.text_payload(v_text) || jsonb_build_object(
    'date', p_date,
    'theme', v_theme,
    'fallback', v_text.category <> v_theme
  );
end;
$$;

revoke all on function public.get_daily_text(text, date) from public;
grant execute on function public.get_daily_text(text, date) to anon, authenticated;

create or replace function public.get_race_text(
  p_mode text default 'freeplay',
  p_lang text default 'en',
  p_category text default null,
  p_difficulty_min integer default 1,
  p_difficulty_max integer default 5,
  p_exclude uuid default null
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_mode text := coalesce(p_mode, 'freeplay');
  v_lang text := coalesce(p_lang, 'en');
  v_min integer := greatest(coalesce(p_difficulty_min, 1), 1);
  v_max integer := least(greatest(coalesce(p_difficulty_max, 5), 1), 5);
  v_text public.texts%rowtype;
begin
  if v_mode not in ('duel', 'room', 'battle-royale', 'freeplay') then
    raise exception 'Invalid mode';
  end if;

  if v_lang not in ('en', 'ar', 'fr', 'arabizi', 'es', 'zgh') then
    v_lang := 'en';
  end if;

  if v_min > v_max then
    v_min := v_max;
  end if;

  select * into v_text
  from public.texts t
  where t.status = 'published'
    and t.lang = v_lang
    and (p_category is null or t.category = p_category)
    and t.difficulty between v_min and v_max
    and (p_exclude is null or t.id <> p_exclude)
  order by random()
  limit 1;

  if not found and p_category is not null then
    select * into v_text
    from public.texts t
    where t.status = 'published'
      and t.lang = v_lang
      and t.difficulty between v_min and v_max
      and (p_exclude is null or t.id <> p_exclude)
    order by random()
    limit 1;
  end if;

  if not found then
    raise exception 'No text is available for that selection';
  end if;

  return public.text_payload(v_text);
end;
$$;

revoke all on function public.get_race_text(text, text, text, integer, integer, uuid) from public;
grant execute on function public.get_race_text(text, text, text, integer, integer, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
