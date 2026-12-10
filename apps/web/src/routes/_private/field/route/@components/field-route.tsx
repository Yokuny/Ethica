import { caseLabel } from '@fielddesk/contracts';
import { Button } from '@fielddesk/ui/components/button';
import { InputGroup, InputGroupInput } from '@fielddesk/ui/components/input-group';
import { ItemDescription, ItemTitle } from '@fielddesk/ui/components/item';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@fielddesk/ui/components/table';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowDown, ArrowUp, ArrowUpRight, LocateFixed, Mail, MapPin, Search } from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import { Checkbox } from '@/components/checkbox.js';
import { DataTable, TableIdentity, TableStack, TableStatus } from '@/components/data-table.js';
import { DefaultEmptyData } from '@/components/default-empty-data.js';
import { formatDisplayDate, formatDisplayTime } from '@/lib/helpers/displayTime.helper.js';
import { formatDateTime } from '@/lib/helpers/formatDate.helper.js';
import { toast } from '@/lib/helpers/toast.helper.js';
import { t } from '@/lib/helpers/translate.helper.js';
import { type DayInspection, geocodeAddressMutation, sendNoticeMutation } from '@/query/inspection.js';
import { LocateAddresses } from '../../@components/locate-addresses.js';
import { MapLeaflet } from '../../@components/map-leaflet.js';
import { conflictingStops, type Point, sortByProximity } from '../../@utils/itinerary.js';
import { findPlaces } from '../../@utils/route-places.js';
import { type PlaceSearch, RoutePlaces } from './route-places.js';
import { TravelCost } from './travel-cost.js';

// Street route on the public OSRM (AD-131) and its length in km (CDE-01); without a route, the map joins the
// stops in a straight line.
const itineraryOsrm = async (points: Point[]): Promise<{ path: Point[]; km?: number }> => {
  const path = points.map((p) => `${p.lng},${p.lat}`).join(';');
  const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${path}?overview=full&geometries=geojson`);
  if (!res.ok) throw new Error('osrm');
  const body = (await res.json()) as {
    routes?: Array<{ distance: number; geometry: { coordinates: [number, number][] } }>;
  };
  const route = body.routes?.[0];
  return route
    ? {
        path: route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
        km: Math.round(route.distance / 100) / 10,
      }
    : { path: points };
};

// Typed starting point (ROT-01, AD-372): kept on this device, so the route opens from it next time.
const START_KEY = 'route-start';
type TypedStart = { address: string; point: Point };
const readStart = (): TypedStart | undefined => {
  try {
    return JSON.parse(localStorage.getItem(START_KEY) ?? 'null') ?? undefined;
  } catch {
    return undefined;
  }
};

// Route planning (CAM-08, CAM-09, AD-239): start from the device location or a typed address (ROT-01), suggested order, time conflict, street
// route, return trip, notice to the parties, travel cost and support on the route. `withDate` (range of more than one
// day): each stop shows its day besides the time.
export function FieldRoute({ data, withDate }: { data: DayInspection[]; withDate: boolean }) {
  const queryClient = useQueryClient();
  const notice = useMutation(sendNoticeMutation(queryClient));
  const geocode = useMutation(geocodeAddressMutation());
  const [locating, setLocating] = useState(false);
  const [address, setAddress] = useState(() => readStart()?.address ?? '');

  const items = useMemo(() => data.filter((item) => item.appointment.status !== 'canceled'), [data]);
  // Order by proximity from the starting point, with the days in order.
  const orderFrom = (point: Point) =>
    sortByProximity(
      point,
      items.map((item) => ({
        id: item.appointment.id,
        day: formatDisplayDate(item.appointment.start),
        coordinates: item.appointment.coordinates,
      })),
    ).map((item) => item.id);
  const [origin, setOrigin] = useState<Point | undefined>(() => readStart()?.point);
  const [order, setOrder] = useState<string[]>(() => (origin ? orderFrom(origin) : []));
  const sorted = useMemo(() => {
    const position = new Map(order.map((id, index) => [id, index]));
    return [...items].sort((a, b) => (position.get(a.appointment.id) ?? 999) - (position.get(b.appointment.id) ?? 999));
  }, [items, order]);
  const conflicts = conflictingStops(sorted.map((item) => item.appointment.start));
  const [returnTrip, setReturnTrip] = useState(false);
  const [placeSearch, setPlaceSearch] = useState<PlaceSearch>();
  const points = [
    ...(origin ? [origin] : []),
    ...sorted.flatMap((item) => (item.appointment.coordinates ? [item.appointment.coordinates] : [])),
    // Back to the starting point (CDE-01).
    ...(origin && returnTrip ? [origin] : []),
  ];
  const itinerary = useQuery({
    queryKey: ['itinerary-osrm', points],
    queryFn: () => itineraryOsrm(points),
    enabled: points.length > 1,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
  const path = itinerary.data?.path ?? points;
  const places = useQuery({
    queryKey: ['route-places', placeSearch, path],
    queryFn: () => findPlaces(placeSearch?.kinds ?? [], placeSearch?.radiusKm ?? 2, path),
    enabled: Boolean(placeSearch?.kinds.length) && path.length > 0,
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
  });
  // The service orders of the route, for the travel expense (CDE-03).
  const routeCases = [
    ...new Map(
      sorted.flatMap((item) =>
        item.legalCase ? [[item.legalCase.id, { id: item.legalCase.id, label: caseLabel(item.legalCase) }]] : [],
      ),
    ).values(),
  ];

  // The days of the route, in order: the travel expense is due on the first one (AD-301).
  const routeDays = items.map((item) => formatDisplayDate(item.appointment.start)).sort();

  function startFrom(point: Point) {
    setOrigin(point);
    setOrder(orderFrom(point));
  }

  function applyMyLocation() {
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        // The device location replaces the typed address, also on the next visit.
        localStorage.removeItem(START_KEY);
        setAddress('');
        startFrom({ lat: position.coords.latitude, lng: position.coords.longitude });
        setLocating(false);
      },
      () => {
        toast.error(t('location_unavailable'));
        setLocating(false);
      },
    );
  }

  function applyAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = address.trim();
    if (!typed) return;
    geocode.mutate(
      { address: typed },
      {
        // Not found keeps the previous starting point.
        onSuccess: (point) => {
          if (!point) return toast.error(t('address_not_located'));
          localStorage.setItem(START_KEY, JSON.stringify({ address: typed, point } satisfies TypedStart));
          startFrom(point);
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function move(index: number, passo: -1 | 1) {
    const ids = sorted.map((item) => item.appointment.id);
    const destination = index + passo;
    if (destination < 0 || destination >= ids.length) return;
    [ids[index], ids[destination]] = [ids[destination] as string, ids[index] as string];
    setOrder(ids);
  }

  const stops = sorted.flatMap((item, index) =>
    item.appointment.coordinates
      ? [
          {
            id: item.appointment.id,
            number: index + 1,
            point: item.appointment.coordinates,
            title: item.appointment.title,
          },
        ]
      : [],
  );

  // Next inspection: the first still scheduled from now on; otherwise the first stop of the day.
  const now = new Date().toISOString();
  const center = (
    sorted.find(
      (item) =>
        item.appointment.coordinates && item.appointment.status === 'scheduled' && item.appointment.start >= now,
    ) ?? sorted.find((item) => item.appointment.coordinates)
  )?.appointment.coordinates;

  return (
    <>
      <MapLeaflet stops={stops} origin={origin} row={path} center={center} places={places.data}>
        <Button variant="outline" className="shadow-sm" disabled={locating || !items.length} onClick={applyMyLocation}>
          <LocateFixed />
          {t('start_from_my_location')}
        </Button>
        <form className="flex w-80 max-w-full gap-2" onSubmit={applyAddress}>
          <InputGroup className="shadow-sm">
            <MapPin />
            <InputGroupInput
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder={t('start_from_address')}
              aria-label={t('start_from_address')}
              maxLength={200}
            />
          </InputGroup>
          <Button
            type="submit"
            size="field"
            variant="outline"
            className="shadow-sm"
            aria-label={t('apply')}
            disabled={geocode.isPending || !items.length || address.trim().length < 3}
          >
            <Search />
          </Button>
        </form>
        {origin && (
          <div className="rounded-md border bg-card px-3 py-2 shadow-sm">
            <Checkbox
              checked={returnTrip}
              onCheckedChange={(checked) => setReturnTrip(Boolean(checked))}
              label={t('include_return_trip')}
              labelClassName="normal-case tracking-normal"
            />
          </div>
        )}
        <LocateAddresses items={items} />
      </MapLeaflet>
      {itinerary.isError && <ItemDescription>{t('route_unavailable_straight_lines')}</ItemDescription>}

      {!items.length ? (
        <DefaultEmptyData title={t('nothing_scheduled_in_period')} />
      ) : (
        // The order of the route in large type at the front, moved with the arrows like the report sections.
        <DataTable>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('order')}</TableHead>
                <TableHead>{t('commitment')}</TableHead>
                <TableHead>{t('when')}</TableHead>
                <TableHead>{t('situation')}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((item, index) => {
                const { appointment } = item;
                return (
                  <TableRow key={appointment.id}>
                    <TableCell>
                      <ItemTitle className="font-semibold text-4xl tabular-nums tracking-tight">{index + 1}º</ItemTitle>
                    </TableCell>
                    <TableCell>
                      <TableIdentity
                        title={appointment.title}
                        description={item.legalCase && caseLabel(item.legalCase)}
                      />
                    </TableCell>
                    <TableCell>
                      <TableStack width="fit">
                        {(withDate ? formatDateTime : formatDisplayTime)(appointment.start)}
                      </TableStack>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        {conflicts.has(index) && <TableStatus variant="error">{t('time_conflict')}</TableStatus>}
                        {!appointment.coordinates && (
                          <TableStatus variant="warning">{t('address_not_located')}</TableStatus>
                        )}
                        {(appointment.notices?.length ?? 0) > 0 && (
                          <TableStatus variant="success">{t('parties_notified')}</TableStatus>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={t('move_up')}
                          disabled={index === 0}
                          onClick={() => move(index, -1)}
                        >
                          <ArrowUp />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={t('move_down')}
                          disabled={index === sorted.length - 1}
                          onClick={() => move(index, 1)}
                        >
                          <ArrowDown />
                        </Button>
                        {/* A wrong address or time is fixed in the appointment itself, opened in the agenda. */}
                        <Button
                          variant="outline"
                          nativeButton={false}
                          render={
                            <Link
                              to="/agenda"
                              search={{ date: formatDisplayDate(appointment.start), appointmentId: appointment.id }}
                            >
                              {t('edit')}
                              <ArrowUpRight />
                            </Link>
                          }
                        />
                        {appointment.caseId && (
                          <Button
                            variant="outline"
                            disabled={notice.isPending}
                            onClick={() =>
                              notice.mutate(
                                { id: appointment.id },
                                {
                                  onSuccess: () => toast.success(t('notice_sent')),
                                  onError: (error) => toast.error(error.message),
                                },
                              )
                            }
                          >
                            <Mail />
                            {t('notify_parties')}
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </DataTable>
      )}
      {items.length > 0 && (
        // Travel cost on the left and support on the route on the right (AD-214); stacked on the phone.
        <div className="grid items-start gap-6 pt-6 lg:grid-cols-2">
          <TravelCost
            routeKm={itinerary.data?.km}
            cases={routeCases}
            days={{ from: routeDays[0] ?? '', to: routeDays.at(-1) ?? '' }}
          />
          <RoutePlaces
            path={path}
            onSearch={setPlaceSearch}
            places={places.data}
            searched={Boolean(placeSearch)}
            isLoading={places.isFetching}
            isError={places.isError}
          />
        </div>
      )}
    </>
  );
}
