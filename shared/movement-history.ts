type Row = Record<string, unknown>;

export function filterMovementHistory(
  movements: Row[],
  {
    search,
    zoneId,
    zoneName,
    from,
    to,
  }: {
    search: string;
    zoneId: string;
    zoneName?: string;
    from: string;
    to: string;
  },
) {
  const needle = search.trim().toLocaleLowerCase('es');
  const start = from ? new Date(`${from}T00:00:00`).getTime() : -Infinity;
  const end = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity;

  return movements
    .map((movement) => ({
      movement,
      time: new Date(String(movement.movementDate ?? '')).getTime(),
    }))
    .filter(({ movement, time }) => {
      const matchesAnimal = [movement.code, movement.earTag, movement.breed]
        .map((value) => String(value ?? ''))
        .join(' ')
        .toLocaleLowerCase('es')
        .includes(needle);
      // Older cached rows only include the zone labels; new rows use stable IDs.
      const matchesZone =
        !zoneId ||
        (movement.originZoneId === undefined
          ? movement.origin === zoneName
          : String(movement.originZoneId) === zoneId) ||
        (movement.destinationZoneId === undefined
          ? movement.destination === zoneName
          : String(movement.destinationZoneId) === zoneId);
      return matchesAnimal && matchesZone && ((!from && !to) || (time >= start && time <= end));
    })
    .sort(
      (a, b) =>
        (Number.isNaN(b.time) ? -Infinity : b.time) - (Number.isNaN(a.time) ? -Infinity : a.time),
    )
    .map(({ movement }) => movement);
}
