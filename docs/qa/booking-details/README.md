# Booking Details: simulator QA

Captured on the iPhone 18 Pro simulator (iOS, debug build, fixture data), 2026-12-15. The preview is `__DEV__` only: a release build shows the real booking in the vehicle card and Overview, and every other section shows its empty state.
Each screenshot opens straight into one state through the dev QA harness:

```sh
xcrun simctl launch booted com.sterow.app -qaScenario booking-details-01-overview   # … through 12-invoice-unpaid-center
```

| Screenshot | Fixture scenario | Reference |
|---|---|---|
| 01-overview.png | inService | docs/design/booking-details/01-overview.jpeg |
| 02-service-details.png | requested | 02-service-details.jpeg |
| 03-estimations.png | estimateSent | 03-estimations.jpeg |
| 04-pickup-drop.png | pickupEnRoute | 04-pickup-drop.jpeg |
| 05-inspections.png | inService | 05-inspections.jpeg |
| 06-track-service.png | inService | 06-track-service.jpeg |
| 07-service-gallery.png | inService | 07-service-gallery.jpeg |
| 08-invoice.png | completed | 08-invoice.jpeg |
| 09-logs.png | completed | 09-logs.jpeg |
| 10-estimations-v2.png | estimateSent | 10-estimations-v2.jpg (replaces 03) |
| 10-estimations-v2-lower.png | estimateSent (scrolled to the section's end) | 10-estimations-v2.jpg, lower half |
| 11-invoice-unpaid-online.png | invoiceUnpaid (Pay Online preselected) | 11-invoice-unpaid-pay-online.jpg |
| 12-invoice-unpaid-center.png | invoiceUnpaid (Pay at Center preselected) | 12-invoice-unpaid-pay-at-center.jpg |

## Visible differences from the references (re-checked 2026-12-15)

Where the references disagree, the majority wins. Collapsed rows are separate cards in 04–09, 11 and 12 but one grouped card in 01, 02 and 10, so they stay separate. The collapsed Booking Overview title is dark in 04–09, 11 and 12 and brown in 02 and 10, so it is dark (brown only while open, as in 01). Section icons sit on tiles in 01–06 and 10–12 and are plain in 07–09, so they keep the tiles.

Still different, and why:
- **Scale:** the references draw the UI at about 0.7× of a 393 pt phone (01 a little larger than the rest). The app keeps text at 12 pt or more and touch targets at 44 pt or more. Collapsed rows are drawn 40 pt tall and reach 46 pt with hitSlop. Long sections therefore scroll where the mockups fit on one screen, and a few long names wrap ("Wheel Alignment & Balancing" in Track Service; the Pay Online reward line on two lines).
- **Placeholders (need real data):** the vehicle photo, the driver photo (initials), the map tile and markers, and the inspection and gallery images.
- **04 Pickup / Drop:** the fixture for this state is now pickup-only, as drawn. A booking with both legs still shows Drop under Pickup.
- **07 Gallery:** a video thumbnail keeps the video badge (the design shows the image badge on every thumbnail). The oil-change description omits the design's garbled "Upload art packet,". The footnote isn't italic, because no italic Plus Jakarta Sans ships with the app.
- **11 / 12 Invoice, unpaid:** the Logs row stays below Invoice, though both designs leave it out.
- **Header:** the screen title keeps the app-wide header style (semibold 20).

Matched in this pass: no tab bar, no status chip in the vehicle card, compact rows and card gaps, smaller section type, the inner panel in Inspections / Track / Invoice, Take Photo and "+ Add More Photo / Video" (Coming soon), filled pickup pin and call icon, tinted driver row, "Last updated:", the design's gallery footnote, bold estimate amounts with compact save / remove (44 pt via hitSlop), the pay-method check beside its title, Download Invoice on one line, and opening a section scrolls only as far as needed (the rows above stay on screen).

Debug vs release: in a debug build every booking, a real signed-in one included, previews the fixture scenario (`BOOKING_DETAIL_SCENARIO`, default In service) with the real booking number and vehicle in the header; the sections follow the scenario's status, not the booking's. A release build shows the real header and Overview and every other section's empty state (`npm run check:preview`; tests in `src/navigation/__tests__/myBookings.test.tsx`).
