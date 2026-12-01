import L from 'leaflet'
import markerPng from '@/assets/icons/marker.png'

export const customMarkerIcon = L.icon({
  iconUrl: markerPng,
  iconSize: [64, 64],
  iconAnchor: [32, 64],
  popupAnchor: [0, -64],
})
