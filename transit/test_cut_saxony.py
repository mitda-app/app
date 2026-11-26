import csv
import io
import os
import tempfile
import unittest
import zipfile

from cut_saxony import cut


def table(header, *data):
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(header)
    w.writerows(data)
    return buf.getvalue()


class CutSaxony(unittest.TestCase):
    def test_keeps_saxon_trips_whole_and_drops_the_rest(self):
        d = tempfile.mkdtemp()
        src, dst = os.path.join(d, 'de.zip'), os.path.join(d, 'sn.zip')
        with zipfile.ZipFile(src, 'w') as z:
            z.writestr('agency.txt', table(['agency_id', 'agency_name'], ['a', 'CVAG'], ['b', 'MVG']))
            z.writestr('routes.txt', table(['route_id', 'agency_id', 'route_type'], ['r1', 'a', '3'], ['r2', 'b', '3']))
            z.writestr('trips.txt', table(['route_id', 'service_id', 'trip_id'], ['r1', 's1', 't1'], ['r2', 's2', 't2']))
            z.writestr('stops.txt', '﻿' + table(
                ['stop_id', 'stop_name', 'stop_lat', 'stop_lon', 'parent_station'],
                ['chem', 'Chemnitz', '50.83', '12.92', 'P'],
                ['P', 'Chemnitz parent', '50.83', '12.92', ''],
                ['berlin', 'Berlin', '52.52', '13.40', ''],
                ['munich', 'München', '48.14', '11.58', '']))
            z.writestr('stop_times.txt', table(
                ['trip_id', 'arrival_time', 'departure_time', 'stop_id', 'stop_sequence'],
                ['t1', '23:00:00', '23:00:00', 'chem', '1'], ['t1', '25:10:00', '25:10:00', 'berlin', '2'],
                ['t2', '23:00:00', '23:00:00', 'munich', '1']))
            z.writestr('calendar_dates.txt', table(['service_id', 'date', 'exception_type'], ['s1', '20261127', '1'], ['s2', '20261127', '1']))

        self.assertEqual(cut(src, dst), 1)
        with zipfile.ZipFile(dst) as z:
            read = lambda n: list(csv.DictReader(io.TextIOWrapper(z.open(n), encoding='utf-8')))
            self.assertEqual([t['trip_id'] for t in read('trips.txt')], ['t1'])
            self.assertEqual({s['stop_id'] for s in read('stops.txt')}, {'chem', 'P', 'berlin'})  # whole trip + parent
            self.assertEqual([s['stop_id'] for s in read('stop_times.txt')], ['chem', 'berlin'])
            self.assertEqual([a['agency_name'] for a in read('agency.txt')], ['CVAG'])
            self.assertEqual([c['service_id'] for c in read('calendar_dates.txt')], ['s1'])


if __name__ == '__main__':
    unittest.main()
