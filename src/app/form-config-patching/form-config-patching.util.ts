import { DestroyRef, WritableSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { combineLatest, Observable } from 'rxjs';
import { FormConfig } from '../components/form-component/form-component.component';

export type OptionsMap = Record<string, Observable<unknown[]>>;

/**
 * Subscribes to all given option sources in parallel and patches
 * the matching fields in the form config signal immutably.
 */
export function patchAutocompleteOptions<T extends FormConfig>(
  configSignal: WritableSignal<T>,
  sources: OptionsMap,
  destroyRef: DestroyRef
): void {
  if (Object.keys(sources).length === 0) return;

  combineLatest(sources)
    .pipe(takeUntilDestroyed(destroyRef))
    .subscribe(optionsByFieldName => {
      configSignal.update(config => ({
        ...config,
        fields: config.fields.map(field =>
          field.name in optionsByFieldName
            ? { ...field, options: optionsByFieldName[field.name] }
            : field
        ),
      }));
    });
}

export type DefaultValuesMap = Record<string, unknown>;

/**
 * Applies default values to a form config.
 * @param config The form config to apply default values to.
 * @param values The default values to apply.
 * @returns A new form config with the default values applied.
 */
export function applyDefaultValues<T extends FormConfig>(config: T, values: object): T {
  const entries = values as DefaultValuesMap;
  if (!entries || Object.keys(entries).length === 0) return config;

  console.log('Applying default values to form config (', config.title, '):', entries);

  return {
    ...config,
    fields: config.fields.map(field =>
      field.name in entries ? { ...field, defaultValue: entries[field.name] } : field
    ),
  };
}

/**
 * Immutably patches `defaultValue` onto the matching fields of a form config signal.
 * Only fields present as keys in `values` are touched; others are left untouched.
 * @param configSignal The signal holding the form config to patch.
 * @param values An object mapping field names to default values.
 */
export function patchFormDefaultValues<T extends FormConfig>(
  configSignal: WritableSignal<T>,
  values: object
): void {
  configSignal.update(config => applyDefaultValues(config, values));
}
