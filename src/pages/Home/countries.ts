import { map } from 'rxjs';
import { CustomTransformOperator, DataFrame, FieldType } from '@grafana/data';

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });

/** "DE" → "🇩🇪 Germany"; an empty or unknown code → "Unknown". */
export function countryLabel(code: unknown): string {
  const cc = typeof code === 'string' ? code.trim().toUpperCase() : '';
  if (!/^[A-Z]{2}$/.test(cc)) {
    return 'Unknown';
  }
  const flag = String.fromCodePoint(...[...cc].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
  let name = cc;
  try {
    name = regionNames.of(cc) ?? cc;
  } catch {
    // Not a region Intl knows: keep the code.
  }
  return `${flag} ${name}`;
}

/**
 * Replaces the ISO codes in the `country` field with a flag and the country's name, and adds rows with no
 * country (visitors whose Faro setup sends no time zone) under "Unknown".
 */
export const countryNames: CustomTransformOperator = () => (source) =>
  source.pipe(
    map((frames: DataFrame[]) =>
      frames.map((frame) => ({
        ...frame,
        fields: frame.fields.map((field) =>
          field.name === 'country'
            ? { ...field, type: FieldType.string, values: field.values.map(countryLabel) }
            : field
        ),
      }))
    )
  );
