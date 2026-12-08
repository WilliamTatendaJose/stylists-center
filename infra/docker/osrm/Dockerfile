# Road routing for the app (distance, travel time and turn-by-turn steps from
# a client to a stylist), self-hosted so client locations stay on our own
# infrastructure. It replaces the public OSRM demo server, which receives
# every request's coordinates and whose usage policy forbids production use.
#
# The map is OpenStreetMap's Zimbabwe extract from Geofabrik, prepared at
# build time, so the image starts serving in seconds and needs no volume.
# Rebuilt monthly by .github/workflows/osrm-map-refresh.yml (see RAILWAY.md, "osrm").
FROM ghcr.io/project-osrm/osrm-backend:v26.7.0-debian AS build
ARG OSM_EXTRACT_URL=https://download.geofabrik.de/africa/zimbabwe-latest.osm.pbf
# The monthly refresh workflow (.github/workflows/osrm-map-refresh.yml) writes
# today's date here, so the build cache can never hand back an older map.
ARG MAP_REFRESHED=manual
RUN echo "Map refresh: ${MAP_REFRESHED}"
ADD ${OSM_EXTRACT_URL} /data/zimbabwe.osm.pbf
# Multi-Level Dijkstra: quick to prepare and small in memory for one country.
RUN osrm-extract -p /opt/car.lua /data/zimbabwe.osm.pbf \
 && osrm-partition /data/zimbabwe.osrm \
 && osrm-customize /data/zimbabwe.osrm \
 && rm /data/zimbabwe.osm.pbf
COPY check-route.sh /usr/local/bin/check-route.sh
RUN check-route.sh

FROM ghcr.io/project-osrm/osrm-backend:v26.7.0-debian
COPY --from=build /data /data
EXPOSE 5000
# "::" so Railway's private network (IPv6) can reach it; Linux also accepts
# IPv4 on the same socket. Only the API talks to it: no public domain.
CMD ["osrm-routed", "--algorithm", "mld", "--ip", "::", "--port", "5000", "/data/zimbabwe.osrm"]
