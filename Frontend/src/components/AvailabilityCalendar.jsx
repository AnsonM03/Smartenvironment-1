import { useEffect, useMemo, useState } from "react";

const weekdays = ["ma", "di", "wo", "do", "vr", "za", "zo"];

function dateKey(date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function dateFromKey(value) {
  if (!value) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}

export default function AvailabilityCalendar({
  availableDays,
  startDate,
  endDate,
  activeDateField,
  onSelectDate
}) {
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const initialDate = dateFromKey(startDate) || new Date();
    return new Date(initialDate.getFullYear(), initialDate.getMonth(), 1);
  });
  const availableDaySet = useMemo(() => new Set(availableDays), [availableDays]);

  useEffect(() => {
    const activeDate = dateFromKey(activeDateField === "start" ? startDate : endDate);
    if (activeDate) {
      setVisibleMonth(new Date(activeDate.getFullYear(), activeDate.getMonth(), 1));
    }
  }, [startDate, endDate, activeDateField]);

  useEffect(() => {
    if (!availableDays.length) return;
    const newestAvailableDate = dateFromKey(availableDays[availableDays.length - 1]);
    setVisibleMonth(new Date(
      newestAvailableDate.getFullYear(),
      newestAvailableDate.getMonth(),
      1
    ));
  }, [availableDays]);

  const today = new Date();
  const monthStart = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const daysInMonth = new Date(
    visibleMonth.getFullYear(),
    visibleMonth.getMonth() + 1,
    0
  ).getDate();
  const firstWeekday = (monthStart.getDay() + 6) % 7;
  const earliestAllowed = new Date(today.getFullYear(), today.getMonth() - 6, today.getDate());
  const monthLabel = visibleMonth.toLocaleDateString("nl-NL", {
    month: "long",
    year: "numeric"
  });
  const currentMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const earliestMonth = new Date(
    earliestAllowed.getFullYear(),
    earliestAllowed.getMonth(),
    1
  );

  return (
    <div className="availability-calendar" aria-label="Kalender met beschikbare meetdagen">
      <div className="availability-calendar-header">
        <button
          type="button"
          className="btn btn-choice"
          aria-label="Vorige maand"
          disabled={visibleMonth <= earliestMonth}
          onClick={() => setVisibleMonth(new Date(
            visibleMonth.getFullYear(),
            visibleMonth.getMonth() - 1,
            1
          ))}
        >
          ‹
        </button>
        <strong aria-live="polite">{monthLabel}</strong>
        <button
          type="button"
          className="btn btn-choice"
          aria-label="Volgende maand"
          disabled={visibleMonth >= currentMonth}
          onClick={() => setVisibleMonth(new Date(
            visibleMonth.getFullYear(),
            visibleMonth.getMonth() + 1,
            1
          ))}
        >
          ›
        </button>
      </div>

      <div className="availability-calendar-grid" role="grid" aria-label={monthLabel}>
        {weekdays.map(day => (
          <span key={day} className="availability-calendar-weekday" role="columnheader">
            {day}
          </span>
        ))}
        {Array.from({ length: firstWeekday }, (_, index) => (
          <span key={`empty-${index}`} aria-hidden="true" />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const date = new Date(
            visibleMonth.getFullYear(),
            visibleMonth.getMonth(),
            index + 1
          );
          const key = dateKey(date);
          const hasData = availableDaySet.has(key);
          const selected = key === startDate || key === endDate;
          const inRange = startDate && endDate && key >= startDate && key <= endDate;
          const outOfRange = key < dateKey(earliestAllowed) || key > dateKey(today);

          return (
            <button
              key={key}
              type="button"
              role="gridcell"
              aria-label={`${date.toLocaleDateString("nl-NL", {
                dateStyle: "long"
              })}${hasData ? ", metingen beschikbaar" : ""}`}
              aria-pressed={selected}
              title={hasData ? "Er zijn metingen op deze dag" : undefined}
              disabled={outOfRange}
              className={[
                "availability-calendar-day",
                hasData ? "has-data" : "",
                selected ? "selected" : "",
                inRange ? "in-range" : ""
              ].filter(Boolean).join(" ")}
              onClick={() => onSelectDate(key)}
            >
              {index + 1}
            </button>
          );
        })}
      </div>

      <p className="availability-calendar-legend">
        <span aria-hidden="true" /> Gemarkeerd = er zijn metingen voor deze meetwaarde
      </p>
    </div>
  );
}
