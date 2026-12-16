export const testIds = {
  appConfig: {
    container: 'data-testid ac-container',
    slaInput: (percentile: string, vital: string, field: 'target' | 'threshold') =>
      `data-testid ac-sla-${percentile}-${vital}-${field}`,
    submit: 'data-testid ac-submit-form',
    reset: 'data-testid ac-reset-sla',
  },
  home: {
    filters: 'data-testid home-filters',
  },
};
