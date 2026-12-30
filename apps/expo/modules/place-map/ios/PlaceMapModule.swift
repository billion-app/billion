import ExpoModulesCore
import MapKit

public class PlaceMapModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PlaceMap")

    View(PlaceMapView.self) {
      Prop("rings") { (view: PlaceMapView, rings: [[[Double]]]) in
        view.rings = rings
      }
      // How many of the first rings the camera frames. Alaska and Hawaii are
      // shaded too, but framing them would shrink the rest to nothing.
      Prop("framed") { (view: PlaceMapView, framed: Int) in
        view.framed = framed
      }
      OnViewDidUpdateProps { (view: PlaceMapView) in
        view.redraw()
      }
    }
  }
}

/// A still map: it sits inside a scrolling page, so it takes no gestures.
class PlaceMapView: ExpoView, MKMapViewDelegate {
  var rings: [[[Double]]] = []
  var framed = 1

  private let map = MKMapView()
  private var area = MKMapRect.null
  private let shade = UIColor(red: 1, green: 0.84, blue: 0.04, alpha: 1)

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    map.delegate = self
    map.isUserInteractionEnabled = false
    map.overrideUserInterfaceStyle = .dark
    map.pointOfInterestFilter = .excludingAll
    map.showsCompass = false
    addSubview(map)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    map.frame = bounds
    frameArea()
  }

  func redraw() {
    map.removeOverlays(map.overlays)
    area = .null
    for (index, ring) in rings.enumerated() {
      // Points arrive as [longitude, latitude].
      let points = ring.compactMap { point -> CLLocationCoordinate2D? in
        point.count == 2
          ? CLLocationCoordinate2D(latitude: point[1], longitude: point[0])
          : nil
      }
      guard points.count > 2 else { continue }
      let polygon = MKPolygon(coordinates: points, count: points.count)
      map.addOverlay(polygon, level: .aboveRoads)
      if index < framed {
        area = area.union(polygon.boundingMapRect)
      }
    }
    frameArea()
  }

  private func frameArea() {
    guard !area.isNull, bounds.width > 0, bounds.height > 0 else { return }
    map.setVisibleMapRect(
      area,
      edgePadding: UIEdgeInsets(top: 28, left: 28, bottom: 28, right: 28),
      animated: false
    )
  }

  func mapView(_ mapView: MKMapView, rendererFor overlay: MKOverlay) -> MKOverlayRenderer {
    guard let polygon = overlay as? MKPolygon else {
      return MKOverlayRenderer(overlay: overlay)
    }
    let renderer = MKPolygonRenderer(polygon: polygon)
    renderer.fillColor = shade.withAlphaComponent(0.34)
    renderer.strokeColor = shade
    renderer.lineWidth = 2
    renderer.lineJoin = .round
    return renderer
  }
}
