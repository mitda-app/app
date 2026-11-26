"""Cut a GTFS zip down to the trips that stop in Saxony (docs/tech/TRANSIT.md).

Usage: python3 cut_saxony.py <germany.zip> <out.zip>
A trip that touches Saxony is kept whole, so trains to Leipzig/Berlin keep all their stops.
"""
import csv
import io
import sys
import zipfile

LAT, LON = (50.17, 51.69), (11.87, 15.04)  # Saxony bounding box, slightly generous


def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))


def fields(z, name):
    with z.open(name) as f:
        return next(csv.reader(io.TextIOWrapper(f, encoding='utf-8-sig')))


def write(out, name, header, it):
    with out.open(name, 'w', force_zip64=True) as f:
        t = io.TextIOWrapper(f, encoding='utf-8', newline='')
        w = csv.DictWriter(t, header, extrasaction='ignore')
        w.writeheader()
        w.writerows(it)
        t.flush()
        t.detach()


def inside(stop):
    try:
        lat, lon = float(stop['stop_lat']), float(stop['stop_lon'])
    except (KeyError, ValueError):
        return False
    return LAT[0] <= lat <= LAT[1] and LON[0] <= lon <= LON[1]


def cut(src, dst):
    z = zipfile.ZipFile(src)
    names = set(z.namelist())
    stops = {s['stop_id']: s for s in rows(z, 'stops.txt')}
    saxony = {k for k, s in stops.items() if inside(s)}
    trips = {st['trip_id'] for st in rows(z, 'stop_times.txt') if st['stop_id'] in saxony}
    if not trips:
        raise SystemExit('no trips in Saxony: wrong feed?')
    trip_rows = [t for t in rows(z, 'trips.txt') if t['trip_id'] in trips]
    routes = {t['route_id'] for t in trip_rows}
    services = {t['service_id'] for t in trip_rows}
    route_rows = [r for r in rows(z, 'routes.txt') if r['route_id'] in routes]
    agencies = {r.get('agency_id', '') for r in route_rows}

    used = set()

    def stop_times():
        for st in rows(z, 'stop_times.txt'):
            if st['trip_id'] in trips:
                used.add(st['stop_id'])
                yield st

    with zipfile.ZipFile(dst, 'w', zipfile.ZIP_DEFLATED) as out:
        write(out, 'stop_times.txt', fields(z, 'stop_times.txt'), stop_times())
        parents = {stops[s].get('parent_station') for s in used if s in stops} - {'', None}
        keep = used | parents
        write(out, 'stops.txt', fields(z, 'stops.txt'), (s for k, s in stops.items() if k in keep))
        write(out, 'trips.txt', fields(z, 'trips.txt'), trip_rows)
        write(out, 'routes.txt', fields(z, 'routes.txt'), route_rows)
        write(out, 'agency.txt', fields(z, 'agency.txt'),
              # routes without agency_id belong to a single-agency feed: keep it
              (a for a in rows(z, 'agency.txt') if a.get('agency_id', '') in agencies or agencies == {''}))
        for n in ('calendar.txt', 'calendar_dates.txt'):
            if n in names:
                write(out, n, fields(z, n), (r for r in rows(z, n) if r['service_id'] in services))
        for n in ('feed_info.txt',):
            if n in names:
                write(out, n, fields(z, n), rows(z, n))
        if 'transfers.txt' in names:
            write(out, 'transfers.txt', fields(z, 'transfers.txt'),
                  (r for r in rows(z, 'transfers.txt') if r.get('from_stop_id') in keep and r.get('to_stop_id') in keep))
    return len(trips)


if __name__ == '__main__':
    print('trips kept:', cut(sys.argv[1], sys.argv[2]))
