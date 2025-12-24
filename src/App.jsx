import { useEffect, useState } from 'react'
import './App.css'
import 'leaflet/dist/leaflet.css'
import { MapContainer } from 'react-leaflet/MapContainer'
import { TileLayer } from 'react-leaflet/TileLayer'
import { Marker, Popup } from 'react-leaflet'
import axios from 'axios'
import { Icon } from 'leaflet'
import Snowfall from 'react-snowfall'
import 'maplibre-gl/dist/maplibre-gl.css';

function App() {
    const [route,setRoute] = useState(null);
    const [cur,setCur] = useState(null);
      const currentLocation = () => {
  const now = new Date();

  // 1. Check if Santa is at a stop
  const atStop = route.find(dest => now >= dest.arrival && now <= dest.departure);
  if (atStop) {
    return {
      lat: atStop.location.lat,
      lng: atStop.location.lng,
      status: "at stop",
      lastDeparture: atStop,
      nextArrival: route[route.indexOf(atStop) + 1] || null
    };
  }

  // 2. Otherwise, find flying segment
  const pastStops = route.filter(dest => dest.departure <= now);
  const futureStops = route.filter(dest => dest.arrival > now);

  const lastDeparture = pastStops[pastStops.length - 1];
  const nextArrival = futureStops[0];

  if (!lastDeparture || !nextArrival) {
    // Before takeoff or after last stop
    return {
      lat: lastDeparture ? lastDeparture.location.lat : route[0].location.lat,
      lng: lastDeparture ? lastDeparture.location.lng : route[0].location.lng,
      status: lastDeparture ? "finished route" : "preparing",
      lastDeparture,
      nextArrival
    };
  }

  // 3. Interpolate position
  const progress = (now - lastDeparture.departure) / (nextArrival.arrival - lastDeparture.departure);
  const lat = lastDeparture.location.lat + (nextArrival.location.lat - lastDeparture.location.lat) * progress;
  const lng = lastDeparture.location.lng + (nextArrival.location.lng - lastDeparture.location.lng) * progress;

  return {
    lat,
    lng,
    status: "en route",
    lastDeparture,
    nextArrival
  };
};

    const takeoff = new Date(Date.UTC(new Date().getUTCFullYear(), 11, 24, 10, 0, 0));
    useEffect(() => {
        async function fetchRoute() {
            const response = (await axios.get("https://firebasestorage.googleapis.com/v0/b/santa-tracker-firebase.appspot.com/o/route%2Fsanta_en.json?alt=media&2018b")).data;
            const res = response.destinations;
            const start = res[0].departure;
        
            const destinations = res.map(dest => {
                // Capture original timestamps
                const oldArrival = dest.arrival;
                const oldDeparture = dest.departure;
            
                // Compute offset and stop duration
                const offset = oldArrival - start;
                const stopDuration = oldDeparture - oldArrival;
            
                // Re-anchor to this year's takeoff
                const newArrival = new Date(takeoff.getTime() + offset);
                const newDeparture = new Date(newArrival.getTime() + stopDuration);
            
                // Return a fresh object
                return {
                    ...dest,
                    offset,
                    arrival: newArrival,
                    departure: newDeparture
                };
            });
            console.log(destinations);
            setRoute(destinations);
        }
      
        fetchRoute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => {
      const interval = setInterval(() => {
        setCur(currentLocation());
      }, 1000);
      return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [route]);
    if(!route || !cur) return <div>Loading...</div>;
    console.log(currentLocation());
    return (
      <>
      <div className='h-screen flex flex-col'>
        <Snowfall
        style={{
        zIndex: 9999
        }} />
        <div className="w-full p-4 bg-red-600 text-white text-center font-bold text-xl flex-none">Santa Tracker<br />
        Santa is currently {cur.status == "en route" ? `between ${cur.lastDeparture.city}, ${cur.lastDeparture.region} and ${cur.nextArrival.city}, ${cur.nextArrival.region}. He is expected to arrive ${timeAgo(cur.nextArrival.arrival)}` : `in ${cur.lastDeparture.city}, ${cur.lastDeparture.region}. He will leave ${timeAgo(cur.lastDeparture.departure)}`}!
        </div>
        <div className="grow">
        <MapContainer center={[cur.lat, cur.lng]} zoom={5} scrollWheelZoom={true} style={{ height: "100%", width: "100%" }}>
          <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="http://services.arcgisonline.com/arcgis/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
          />
          {route.map((dest, index) => {
          return dest.departure < new Date() ? (
            <Marker key={index} position={[dest.location.lat, dest.location.lng]} icon={
            new Icon({
              iconUrl: "/gift.png",
              iconSize: [32,32],
              iconAnchor: [20,20],
            })
            }>
            <Popup>
              <strong>{dest.city}, {dest.region}</strong><br />
              Arrival: {dest.arrival.toUTCString()}<br />
              Departure: {dest.departure.toUTCString()}
            </Popup>
            </Marker>
          ) : null;
          })}
          {cur && (
          // eslint-disable-next-line no-undef
          <Marker position={[cur.lat, cur.lng]} icon={new L.Icon({
            iconUrl: "/santa.png",
            iconSize: [40, 40],
            iconAnchor: [20, 20],
          })}>
          </Marker>
          )}
        </MapContainer>
        </div>
        <div className="w-full p-4 bg-red-600 text-white text-center font-bold text-lg flex-none">
        Built by <a href="https://deveroonie.co.uk" className="underline">Deveroonie</a>. All Rights Reserved.
        </div>
      </div>
      </>
    )
}

function timeAgo(date) {
  const now = new Date();
  const diff = (date - now) / 1000; // difference in seconds

  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

  if (Math.abs(diff) < 60) {
    return rtf.format(Math.round(diff), 'second');
  } else if (Math.abs(diff) < 3600) {
    return rtf.format(Math.round(diff / 60), 'minute');
  } else if (Math.abs(diff) < 86400) {
    return rtf.format(Math.round(diff / 3600), 'hour');
  } else {
    return rtf.format(Math.round(diff / 86400), 'day');
  }
}


export default App
