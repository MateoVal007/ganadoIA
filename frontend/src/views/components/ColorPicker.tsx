import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Plus } from 'lucide-react';
import { clampChannel, hexToHsv, hsvToHex, hsvToRgb, rgbToHsv, type Hsv } from '../../utils/color';
import styles from './ColorPicker.module.css';

// Paleta básica al estilo del editor de colores de Windows / Paint.
const BASIC_COLORS = [
  '#f28b82',
  '#e53935',
  '#8d4b4b',
  '#a0453f',
  '#3e0a0a',
  '#a7ffff',
  '#6ef7ff',
  '#3b82f6',
  '#1027ff',
  '#0a1a99',
  '#1e3a8a',
  '#0a1580',
  '#fff59d',
  '#ffeb3b',
  '#f4a261',
  '#f28b5b',
  '#7a4a12',
  '#7a7a1a',
  '#8a8af0',
  '#7b2ff7',
  '#3a7fbf',
  '#0a0a4a',
  '#5b1a6b',
  '#3d0a4a',
  '#a7f59a',
  '#a3f04a',
  '#76e34a',
  '#7cf06a',
  '#6ef08f',
  '#8a8a4a',
  '#f29ac2',
  '#f29af0',
  '#e23ff0',
  '#e0367a',
  '#8a8ac2',
  '#7a1a4a',
  '#3b7a1a',
  '#3a7a4a',
  '#3a7a7a',
  '#4a8a8a',
  '#1a3a0a',
  '#1a4a4a',
  '#7a1a7a',
  '#3a1a7a',
  '#000000',
  '#808080',
  '#c0c0c0',
  '#ffffff',
];
const CUSTOM_SLOTS = 12;
const STORAGE_KEY = 'ganadoia.customColors';

const readCustom = (): string[] => {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as unknown;
    return Array.isArray(stored)
      ? stored.filter((c) => typeof c === 'string').slice(0, CUSTOM_SLOTS)
      : [];
  } catch {
    return [];
  }
};

type Mode = 'RGB' | 'HSV';

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
}

/**
 * Selector de colores como el de Paint: el cuadro elige tono (horizontal) y saturación
 * (vertical), la barra ajusta el brillo, y a la derecha se escribe el color exacto.
 */
export function ColorPicker({ value, onChange }: ColorPickerProps) {
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value) ?? { h: 150, s: 0.7, v: 0.55 });
  const [hexDraft, setHexDraft] = useState(value);
  const [mode, setMode] = useState<Mode>('RGB');
  const [custom, setCustom] = useState<string[]>(readCustom);
  const spectrum = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLDivElement>(null);
  const hex = hsvToHex(hsv);

  // Cambios que llegan de afuera (otro plan, duplicar…) sin perder el tono si el color es gris.
  useEffect(() => {
    if (value.toLowerCase() === hsvToHex(hsv)) return;
    const next = hexToHsv(value);
    if (next) {
      setHsv(next);
      setHexDraft(value);
    }
    // Solo reacciona al valor externo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const emit = (next: Hsv) => {
    const normalized = {
      h: (next.h + 360) % 360,
      s: clampChannel(next.s, 1),
      v: clampChannel(next.v, 1),
    };
    setHsv(normalized);
    const nextHex = hsvToHex(normalized);
    setHexDraft(nextHex);
    onChange(nextHex);
  };

  const pick = (event: PointerEvent<HTMLDivElement>, target: 'spectrum' | 'slider') => {
    const box = (target === 'spectrum' ? spectrum : slider).current!.getBoundingClientRect();
    const x = clampChannel((event.clientX - box.left) / box.width, 1);
    const y = clampChannel((event.clientY - box.top) / box.height, 1);
    if (target === 'spectrum') emit({ ...hsv, h: Math.min(x * 360, 359.9), s: 1 - y });
    else emit({ ...hsv, v: 1 - y });
  };
  const dragHandlers = (target: 'spectrum' | 'slider') => ({
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      pick(event, target);
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) pick(event, target);
    },
  });

  const onSpectrumKey = (event: KeyboardEvent) => {
    const step = event.shiftKey ? 10 : 2;
    const moves: Record<string, Partial<Hsv>> = {
      ArrowLeft: { h: hsv.h - step },
      ArrowRight: { h: hsv.h + step },
      ArrowUp: { s: hsv.s + step / 100 },
      ArrowDown: { s: hsv.s - step / 100 },
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    emit({ ...hsv, ...move });
  };
  const onSliderKey = (event: KeyboardEvent) => {
    const step = (event.shiftKey ? 10 : 1) / 100;
    const delta = { ArrowUp: step, ArrowRight: step, ArrowDown: -step, ArrowLeft: -step }[
      event.key
    ];
    if (delta === undefined) return;
    event.preventDefault();
    emit({ ...hsv, v: hsv.v + delta });
  };

  const [r, g, b] = hsvToRgb(hsv);
  const fields =
    mode === 'RGB'
      ? ([
          ['Rojo', r, 255, (n: number) => emit(rgbToHsv(n, g, b))],
          ['Verde', g, 255, (n: number) => emit(rgbToHsv(r, n, b))],
          ['Azul', b, 255, (n: number) => emit(rgbToHsv(r, g, n))],
        ] as const)
      : ([
          ['Tono', Math.round(hsv.h), 359, (n: number) => emit({ ...hsv, h: n })],
          ['Saturación', Math.round(hsv.s * 100), 100, (n: number) => emit({ ...hsv, s: n / 100 })],
          ['Brillo', Math.round(hsv.v * 100), 100, (n: number) => emit({ ...hsv, v: n / 100 })],
        ] as const);

  const addCustom = () => {
    const next = [hex, ...custom.filter((color) => color !== hex)].slice(0, CUSTOM_SLOTS);
    setCustom(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Sin almacenamiento disponible: los colores personalizados duran lo que dure la página.
    }
  };
  const choose = (color: string) => {
    const next = hexToHsv(color);
    if (next) emit(next);
  };

  return (
    <div className={styles.picker}>
      <div className={styles.top}>
        <div
          ref={spectrum}
          className={styles.spectrum}
          role="slider"
          tabIndex={0}
          aria-label="Tono y saturación"
          aria-valuenow={Math.round(hsv.h)}
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuetext={`Tono ${Math.round(hsv.h)} grados, saturación ${Math.round(hsv.s * 100)} %`}
          onKeyDown={onSpectrumKey}
          {...dragHandlers('spectrum')}
        >
          <span
            className={styles.marker}
            style={{ left: `${(hsv.h / 360) * 100}%`, top: `${(1 - hsv.s) * 100}%` }}
          />
        </div>
        <div className={styles.preview} style={{ background: hex }} aria-hidden="true" />
        <div
          ref={slider}
          className={styles.slider}
          style={{ background: `linear-gradient(${hsvToHex({ ...hsv, v: 1 })}, #000)` }}
          role="slider"
          tabIndex={0}
          aria-label="Brillo"
          aria-orientation="vertical"
          aria-valuenow={Math.round(hsv.v * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          onKeyDown={onSliderKey}
          {...dragHandlers('slider')}
        >
          <span className={styles.thumb} style={{ top: `${(1 - hsv.v) * 100}%` }} />
        </div>
        <div className={styles.fields}>
          <input
            className={styles.hex}
            aria-label="Color en hexadecimal"
            value={hexDraft}
            spellCheck={false}
            maxLength={7}
            onChange={(event) => {
              setHexDraft(event.target.value);
              const next = hexToHsv(event.target.value);
              if (next && /^#?[0-9a-f]{6}$/i.test(event.target.value.trim())) emit(next);
            }}
            onBlur={() => setHexDraft(hex)}
          />
          <select
            aria-label="Modelo de color"
            value={mode}
            onChange={(event) => setMode(event.target.value as Mode)}
          >
            <option value="RGB">RGB</option>
            <option value="HSV">HSV</option>
          </select>
          {fields.map(([label, current, max, apply]) => (
            <label key={label} className={styles.channel}>
              <input
                type="number"
                min={0}
                max={max}
                value={current}
                onChange={(event) =>
                  event.target.value !== '' && apply(clampChannel(Number(event.target.value), max))
                }
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className={styles.palettes}>
        <section>
          <h4>Colores básicos</h4>
          <div className={styles.swatches}>
            {BASIC_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                className={styles.swatch}
                style={{ background: color }}
                aria-label={`Usar ${color}`}
                aria-pressed={color === hex}
                onClick={() => choose(color)}
              />
            ))}
          </div>
        </section>
        <section>
          <div className={styles.paletteHeader}>
            <h4>Colores personalizados</h4>
            <button
              type="button"
              className={styles.add}
              onClick={addCustom}
              aria-label="Guardar el color actual en colores personalizados"
              title="Guardar el color actual"
            >
              <Plus size={16} />
            </button>
          </div>
          <div className={`${styles.swatches} ${styles.customSwatches}`}>
            {Array.from({ length: CUSTOM_SLOTS }, (_, index) => {
              const color = custom[index];
              return color ? (
                <button
                  key={color}
                  type="button"
                  className={styles.swatch}
                  style={{ background: color }}
                  aria-label={`Usar ${color}`}
                  aria-pressed={color === hex}
                  onClick={() => choose(color)}
                />
              ) : (
                <span key={`empty-${index}`} className={styles.empty} aria-hidden="true" />
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
