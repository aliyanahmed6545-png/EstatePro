import { useEffect, useState } from "react";
import { getLocations } from "../services/locationService.js";
import { getErrorMessage } from "../services/api.js";

// Loads the location list for forms and filters
export default function useLocations() {
  const [state, setState] = useState({ locations: [], loading: true, error: "" });

  useEffect(() => {
    let active = true;
    getLocations()
      .then((locations) => active && setState({ locations, loading: false, error: "" }))
      .catch((error) => active && setState({ locations: [], loading: false, error: getErrorMessage(error) }));
    return () => {
      active = false;
    };
  }, []);

  return state;
}
