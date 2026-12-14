# Booking Details: simulator QA

These were captured on the iPhone 18 Pro simulator (iOS, debug build, fixture data). The preview is `__DEV__` only: a release build shows the real booking in the vehicle card and Overview, and every other section shows its empty state.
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

## Visible differences from the references

All screens:
- Each collapsed section is a separate card. In 01–03 the reference groups the rows below the open section into one card.
- Collapsed rows are 56 pt tall, for the 44 pt minimum touch target, so they are a little taller than in the mockups.
- The vehicle card is pinned above the accordion, so it stays visible while you scroll.
- The vehicle image is the app's grey placeholder car. The status chip next to the booking number is an addition and is not in the references.
- Times use a two-digit hour ("02:18 PM").

By screen:
- **01 Overview:** "AutoCare Garage, Gachibowli" wraps onto two lines at this width.
- **02 Service details:** matches the reference: trash icons and the dashed Add button appear only while the booking is requested.
- **03 Estimations:** the table, totals and band match. The Accept / Revise buttons are below the fold. The estimate line rows have no trash icons.
- **04 Pickup / Drop:** the map is a static drawn placeholder, not a live map tile. The driver avatar shows initials instead of a photo.
- **05 Inspections:** the photos are grey placeholders, because no sample images ship with the fixtures. Capture is off, so empty slots show "Awaiting photo" and no Take Photo button.
- **06 Track service:** the label is now "Updated: Today, 2:18 PM" on one line next to "Service Items (5)". The screenshot predates that change and still shows "Last updated" wrapped onto two lines.
- **07 Gallery:** the thumbnails are placeholders. The footnote "Files stay available for 7 days after upload." was added.
- **08 Invoice:** matches the layout. Download / Share / Print are below the fold.
- **09 Logs:** entries from before today show the date ("13 Dec 2026, 08:12 PM"), not "Yesterday"; the formatter only words Today and Tomorrow.
- **10 Estimations v2:** each line has Save for later (bookmark) and Remove (trash) as 44 pt touch targets, so longer names ("Air Filter Cleaning / Replacement", "Brake Inspection & Cleaning", "General Health Check (40 point)") wrap onto two lines; in the design they fit on one. 10-estimations-v2.png shows the table; 10-estimations-v2-lower.png shows the rest: "+ Add Service / Item", Saved for Later (2) and Accept / Revise. On this width "Accept Estimation" wraps onto two lines instead of being cut off; in the design both labels fit on one line. Edits are local and reset when the screen is opened again; a removed line cannot be restored in this phase.
- **11 / 12 Invoice, unpaid:** these launches scroll to the end of the Invoice section (the DEV-only `alignSectionEnd` QA option), so the shot starts partway down the Service Items. On this phone width the payment cards are narrower than in the designs: "Gain 120 reward points on online payment" wraps onto three lines (one line in the design), and the check sits in the card's top-right corner instead of at the right edge, so the titles keep their full width. The header status chip reads "Invoiced", which isn't in the designs. There is no pay button, as in the designs.

Fixed during QA: the gallery thumbnails drew at zero width on the device (a percentage width combined with aspectRatio); the map markers didn't sit on the route ends; and the Track header wrapped "Service Items (5)" onto two lines.
