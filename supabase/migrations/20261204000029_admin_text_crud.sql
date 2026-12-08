-- Owner-only CRUD for the reviewed text corpus. All writes are validated and
-- audited, and a text that already backs a Daily Gauntlet date cannot be
-- deleted (unpublish it instead).

create or replace function public.admin_list_texts(
  p_search text default null,
  p_status text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  v_search text := nullif(trim(coalesce(p_search, '')), '');
  v_limit integer := greatest(1, least(coalesce(p_limit, 50), 100));
  v_offset integer := greatest(0, coalesce(p_offset, 0));
  v_total integer := 0;
  v_rows jsonb := '[]'::jsonb;
begin
  if not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  if p_status is not null and p_status not in ('draft', 'review', 'published') then
    raise exception 'Invalid status';
  end if;

  select count(*)::int
    into v_total
  from public.texts t
  where (p_status is null or t.status = p_status)
    and (
      v_search is null
      or t.title ilike '%' || v_search || '%'
      or t.slug ilike '%' || v_search || '%'
      or t.content ilike '%' || v_search || '%'
    );

  select coalesce(jsonb_agg(row_to_json(page) order by page.created_at desc), '[]'::jsonb)
    into v_rows
  from (
    select
      t.id,
      t.slug,
      t.lang,
      t.dir,
      t.title,
      t.category,
      t.difficulty,
      t.chars,
      t.status,
      t.tags,
      t.summary,
      t.author,
      t.license,
      t.source_name,
      t.source_url,
      t.content,
      t.created_at,
      (select count(*)::int from public.daily_texts d where d.text_id = t.id) as daily_uses
    from public.texts t
    where (p_status is null or t.status = p_status)
      and (
        v_search is null
        or t.title ilike '%' || v_search || '%'
        or t.slug ilike '%' || v_search || '%'
        or t.content ilike '%' || v_search || '%'
      )
    order by t.created_at desc
    limit v_limit offset v_offset
  ) page;

  return jsonb_build_object('rows', v_rows, 'total', v_total);
end;
$$;

revoke all on function public.admin_list_texts(text, text, integer, integer) from public;
grant execute on function public.admin_list_texts(text, text, integer, integer) to authenticated;

create or replace function public.admin_upsert_text(
  p_id uuid,
  p_slug text,
  p_lang text,
  p_dir text,
  p_title text,
  p_category text,
  p_difficulty integer,
  p_content text,
  p_status text,
  p_tags text[] default '{}',
  p_summary text default null,
  p_author text default null,
  p_license text default 'original',
  p_source_name text default null,
  p_source_url text default null,
  p_takeaways jsonb default null,
  p_glossary jsonb default null,
  p_code_lang text default null,
  p_code_notes text default null
)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
  v_action text;
begin
  if v_user is null or not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  p_slug := lower(trim(coalesce(p_slug, '')));
  p_title := trim(coalesce(p_title, ''));
  p_content := coalesce(p_content, '');

  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or char_length(p_slug) > 80 then
    raise exception 'Slug must be lowercase words separated by hyphens';
  end if;

  if char_length(p_title) = 0 or char_length(p_title) > 120 then
    raise exception 'Title must be between 1 and 120 characters';
  end if;

  if char_length(p_content) = 0 or char_length(p_content) > 5000 then
    raise exception 'Content must be between 1 and 5000 characters';
  end if;

  if p_lang is null or p_lang not in ('en', 'ar', 'fr', 'arabizi', 'es', 'zgh') then
    raise exception 'Invalid language';
  end if;

  p_dir := coalesce(nullif(trim(p_dir), ''), case when p_lang = 'ar' then 'rtl' else 'ltr' end);
  if p_dir not in ('ltr', 'rtl') then
    raise exception 'Invalid direction';
  end if;

  if p_category is null or p_category not in ('common', 'prose', 'code', 'science', 'history', 'quotes') then
    raise exception 'Invalid category';
  end if;

  if p_difficulty is null or p_difficulty < 1 or p_difficulty > 5 then
    raise exception 'Difficulty must be between 1 and 5';
  end if;

  if p_status is null or p_status not in ('draft', 'review', 'published') then
    raise exception 'Invalid status';
  end if;

  if p_summary is not null and char_length(p_summary) > 500 then
    raise exception 'Summary cannot exceed 500 characters';
  end if;

  if p_author is not null and char_length(p_author) > 120 then
    raise exception 'Author cannot exceed 120 characters';
  end if;

  if p_license is null or char_length(trim(p_license)) = 0 or char_length(p_license) > 60 then
    raise exception 'License must be between 1 and 60 characters';
  end if;

  if p_source_name is not null and char_length(p_source_name) > 160 then
    raise exception 'Source name is too long';
  end if;

  if p_source_url is not null and p_source_url !~ '^https?://' then
    raise exception 'Source URL must start with http:// or https://';
  end if;

  if p_takeaways is not null and jsonb_typeof(p_takeaways) <> 'array' then
    raise exception 'Takeaways must be an array';
  end if;

  if p_glossary is not null and jsonb_typeof(p_glossary) <> 'array' then
    raise exception 'Glossary must be an array';
  end if;

  if exists (select 1 from public.texts where slug = p_slug and id is distinct from p_id) then
    raise exception 'That slug is already in use';
  end if;

  if p_id is null then
    insert into public.texts (
      slug, lang, dir, title, category, difficulty, content, status, tags,
      summary, author, license, source_name, source_url, takeaways, glossary,
      code_lang, code_notes, reviewed_by, reviewed_at
    )
    values (
      p_slug, p_lang, p_dir, p_title, p_category, p_difficulty, p_content, p_status,
      coalesce(p_tags, '{}'), p_summary, p_author, p_license, p_source_name, p_source_url,
      coalesce(p_takeaways, '[]'::jsonb), coalesce(p_glossary, '[]'::jsonb),
      p_code_lang, p_code_notes,
      case when p_status = 'published' then split_part(coalesce(p_author, 'admin'), ' ', 1) else null end,
      case when p_status = 'published' then now() else null end
    )
    returning id into v_id;

    v_action := 'text_create';
  else
    update public.texts
    set slug = p_slug,
        lang = p_lang,
        dir = p_dir,
        title = p_title,
        category = p_category,
        difficulty = p_difficulty,
        content = p_content,
        status = p_status,
        tags = coalesce(p_tags, '{}'),
        summary = p_summary,
        author = p_author,
        license = p_license,
        source_name = p_source_name,
        source_url = p_source_url,
        takeaways = coalesce(p_takeaways, takeaways),
        glossary = coalesce(p_glossary, glossary),
        code_lang = p_code_lang,
        code_notes = p_code_notes,
        reviewed_by = case when p_status = 'published' then coalesce(reviewed_by, 'admin') else reviewed_by end,
        reviewed_at = case when p_status = 'published' then coalesce(reviewed_at, now()) else null end
    where id = p_id;

    if not found then
      raise exception 'Text not found';
    end if;

    v_id := p_id;
    v_action := 'text_update';
  end if;

  insert into public.admin_audit_log (actor, key, before, after)
  values (
    v_user,
    v_action,
    case when p_id is null then '{}'::jsonb else jsonb_build_object('id', p_id) end,
    jsonb_build_object('id', v_id, 'slug', p_slug, 'status', p_status)
  );

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

revoke all on function public.admin_upsert_text(
  uuid, text, text, text, text, text, integer, text, text, text[], text, text, text, text, text, jsonb, jsonb, text, text
) from public;
grant execute on function public.admin_upsert_text(
  uuid, text, text, text, text, text, integer, text, text, text[], text, text, text, text, text, jsonb, jsonb, text, text
) to authenticated;

create or replace function public.admin_delete_text(p_id uuid)
returns jsonb
language plpgsql
security definer set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_slug text;
  v_daily integer := 0;
begin
  if v_user is null or not public.is_owner() then
    raise exception 'Not allowed';
  end if;

  select slug into v_slug from public.texts where id = p_id;
  if not found then
    raise exception 'Text not found';
  end if;

  select count(*)::int into v_daily from public.daily_texts where text_id = p_id;
  if v_daily > 0 then
    raise exception 'This text is used by a daily gauntlet; unpublish it instead';
  end if;

  delete from public.texts where id = p_id;

  insert into public.admin_audit_log (actor, key, before, after)
  values (
    v_user,
    'text_delete',
    jsonb_build_object('id', p_id, 'slug', v_slug),
    '{}'::jsonb
  );

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.admin_delete_text(uuid) from public;
grant execute on function public.admin_delete_text(uuid) to authenticated;

notify pgrst, 'reload schema';
