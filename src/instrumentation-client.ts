import { startBrowserReports } from '~/lib/observability/browser-reports';

void startBrowserReports();

export { reportRouterTransition as onRouterTransitionStart } from '~/lib/observability/browser-reports';
