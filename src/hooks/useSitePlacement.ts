import { useEffect, useState } from 'react';
import {
  DEFAULT_SITE_PLACEMENT,
  loadSavedPlacement,
  PLACEMENT_EVENT_NAME,
  type SitePlacement,
} from '../utils/geoProjection';

/**
 * React hook keeping all map views, Google Maps links, and WhatsApp pins
 * synchronized with the calibrated Dewada Green site location.
 */
export function useSitePlacement(): SitePlacement {
  const [placement, setPlacement] = useState<SitePlacement>(() =>
    typeof window !== 'undefined' ? loadSavedPlacement() : DEFAULT_SITE_PLACEMENT
  );

  useEffect(() => {
    const onUpdated = (e: Event) => {
      const custom = e as CustomEvent<SitePlacement>;
      if (custom.detail) setPlacement(custom.detail);
      else setPlacement(loadSavedPlacement());
    };
    window.addEventListener(PLACEMENT_EVENT_NAME, onUpdated);
    return () => window.removeEventListener(PLACEMENT_EVENT_NAME, onUpdated);
  }, []);

  return placement;
}
