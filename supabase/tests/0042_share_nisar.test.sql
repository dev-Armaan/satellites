-- Checks for 0042_share_nisar.sql. Run as begin; <0042>; <this file>; rollback.  Nothing survives.
-- Row writes only (test shares, at a point in the South Atlantic no real share uses); no DDL on existing tables.

do $$
declare
  t   numeric := round(extract(epoch from now()) * 1000) - 3600000;
  pay jsonb;
  id1 text;
  cap jsonb;
begin
  pay := jsonb_build_object(
    'placeLabel', 'Test 0042', 'lat', -54.32, 'lon', 3.41, 'satName', 'NISAR',
    'pass', jsonb_build_object('norad', 65053, 'verdict', 'imaged', 'tClosest', t, 'altitudeKm', 747, 'offNadirDeg', 33.1),
    'capture', jsonb_build_object(
      'collection', 'nisar-gcov', 'itemId', 'NISAR_L2_Geocoded_Polarimetric_Covariance@2026-12-20T00:25:10Z@dual',
      'provider', 'gibs', 'platform', 'nisar', 'datetime', t - 5000, 'gsdM', 20));

  -- A NISAR image is kept, as sent.
  id1 := public.create_share(pay);
  select capture into cap from public.shares where id = id1;
  if cap ->> 'collection' is distinct from 'nisar-gcov'
     or cap ->> 'itemId' is distinct from 'NISAR_L2_Geocoded_Polarimetric_Covariance@2026-12-20T00:25:10Z@dual'
     or cap ->> 'provider' is distinct from 'gibs'
     or (cap ->> 'gsdM')::numeric is distinct from 20 then
    raise exception 'nisar capture not kept: %', cap;
  end if;

  -- What was allowed before still is.
  id1 := public.create_share(jsonb_set(jsonb_set(jsonb_set(pay, '{capture,collection}', '"eumetsat-meteosat-0deg"'),
                                       '{capture,itemId}', '"mtg_fd:rgb_geocolour@2026-11-11T06:50:00Z"'),
                                       '{capture,provider}', '"eumetsat"'));
  select capture into cap from public.shares where id = id1;
  if cap ->> 'collection' is distinct from 'eumetsat-meteosat-0deg' then
    raise exception 'meteosat capture lost: %', cap;
  end if;

  -- A collection nobody allowed is still dropped, and the share is still made.
  id1 := public.create_share(jsonb_set(pay, '{capture,collection}', '"nisar-gslc"'));
  select capture into cap from public.shares where id = id1;
  if id1 is null or cap is not null then
    raise exception 'unknown collection kept: %', cap;
  end if;

  raise notice '0042 ok';
end
$$;
