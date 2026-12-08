export function RecordChart({
  counts,
  label,
  selectedDay,
  onSelectDay,
}: {
  counts: number[];
  label: string;
  selectedDay: number;
  onSelectDay: (day: number) => void;
}) {
  const total = counts.reduce((sum, count) => sum + count, 0);
  const peak = Math.max(1, ...counts);
  const step = Math.ceil(peak / 4);
  const intervals = Math.ceil(peak / step);
  const max = intervals * step;
  const columns = `repeat(${counts.length}, minmax(0, 1fr))`;

  return (
    <>
      <figure className="record-chart">
        <figcaption>
          <strong>{label}の日別回数</strong>
          <span>
            月合計 <b>{total}</b>回
          </span>
        </figcaption>
        <div className="chart-axes" role="img" aria-label={`${label}の日別回数グラフ`}>
          <div className="chart-scale" aria-hidden="true">
            {Array.from({ length: intervals + 1 }, (_, i) => (
              <span key={i} style={{ bottom: `${(100 * i) / intervals}%` }}>
                {i * step}
              </span>
            ))}
          </div>
          <div
            className="chart-plot"
            aria-hidden="true"
            style={{ gridTemplateColumns: columns, backgroundSize: `100% ${100 / intervals}%` }}
          >
            {counts.map((count, index) => (
              <div
                key={index}
                className={index + 1 === selectedDay ? 'chart-day selected' : 'chart-day'}
              >
                <span style={{ height: `${(100 * count) / max}%` }} />
              </div>
            ))}
          </div>
          <div className="chart-days" aria-hidden="true" style={{ gridTemplateColumns: columns }}>
            {[1, 5, 10, 15, 20, 25, counts.length].map((day) => (
              <span key={day} style={{ gridColumn: day }}>
                {day}
              </span>
            ))}
          </div>
        </div>
      </figure>
      <div className="chart-date">
        <label htmlFor="chart-day">日付別の回数</label>
        <select
          id="chart-day"
          value={selectedDay}
          onChange={(e) => onSelectDay(Number(e.target.value))}
        >
          {counts.map((count, index) => (
            <option key={index} value={index + 1}>
              {index + 1}日（{count}回）
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
