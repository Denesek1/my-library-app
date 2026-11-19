import { useEffect, useRef, useState } from "react";
import {
  calculateFinance,
  createState,
  estimateNeededSpots,
  occupancyPercent,
  tick,
} from "../parkingSimulation";

const REPORT_INTERVAL_SEC = 30;

interface Report {
  second: number;
  spotCount: number;
  profit: number;
  needed: number;
  optimal: boolean;
}

export default function ParkingPage() {
  const [state, setState] = useState(createState);
  const [running, setRunning] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const lastReportSecRef = useRef<number>(-1);
  const prevProfitRef = useRef<number>(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setState(tick), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (!running) return;
    const sec = state.currentSecond;
    if (sec === 0) return;
    if (sec % REPORT_INTERVAL_SEC !== 0) return;
    if (lastReportSecRef.current === sec) return;

    const currentProfit = calculateFinance(state).profit;
    const periodProfit = currentProfit - prevProfitRef.current;
    const needed = estimateNeededSpots(state);

    setReports((prev) => [
      ...prev,
      {
        second: sec,
        spotCount: state.spots.length,
        profit: periodProfit,
        needed,
        optimal: state.spots.length >= needed,
      },
    ]);
    prevProfitRef.current = currentProfit;
    lastReportSecRef.current = sec;
  }, [state, running]);

  const finance = calculateFinance(state);
  const load = occupancyPercent(state);

  const addSpot = () =>
    setState((prev) => ({
      ...prev,
      spots: [
        ...prev.spots,
        { id: prev.spots.length + 1, status: "free", secondsLeft: 0 },
      ],
    }));

  return (
    <div style={{ padding: 24 }}>
      <h1>Парковка</h1>

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <button onClick={() => setRunning(true)} disabled={running}>Старт</button>
        <button onClick={() => setRunning(false)} disabled={!running}>Пауза</button>
        <button
          onClick={() => {
            setRunning(false);
            setState(createState());
            setReports([]);
            lastReportSecRef.current = -1;
            prevProfitRef.current = 0;
          }}
        >
          Сброс
        </button>
        <button onClick={addSpot}>+1 место</button>
      </div>

      <h2>Статистика</h2>
      <p>Время: {state.currentSecond} сек</p>
      <p>Обслужено: {state.served}</p>
      <p>Отказов: {state.rejected}</p>
      <p>Загруженность: {load.toFixed(1)}%</p>

      <h2>Финансы</h2>
      <p>Доход: {finance.income} ₽</p>
      <p>Затраты: {finance.costs} ₽</p>
      <p>
        Прибыль:{" "}
        <b style={{ color: finance.profit >= 0 ? "green" : "red" }}>
          {finance.profit} ₽
        </b>
      </p>

      <h2>Места</h2>
      <table border={1} cellPadding={6} style={{ borderCollapse: "collapse" }}>
        <thead>
          <tr><th>Место</th><th>Статус</th><th>Осталось, сек</th></tr>
        </thead>
        <tbody>
          {state.spots.map((s) => (
            <tr key={s.id}>
              <td>#{s.id}</td>
              <td style={{ color: s.status === "free" ? "green" : "orange" }}>
                {s.status === "free" ? "свободно" : "занято"}
              </td>
              <td>{s.status === "occupied" ? s.secondsLeft : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {reports.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <h2>Отчёты по 30 секунд</h2>
          <table border={1} cellPadding={6} style={{ borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th>Секунда</th>
                <th>Мест</th>
                <th>Прибыль за период</th>
                <th>Итого</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((r) => (
                <tr key={r.second}>
                  <td>{r.second} сек</td>
                  <td>{r.spotCount}</td>
                  <td>{r.profit} ₽</td>
                  <td>
                    <b>
                      {r.optimal ? "Оптимально" : "Не оптимально"}
                    </b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}