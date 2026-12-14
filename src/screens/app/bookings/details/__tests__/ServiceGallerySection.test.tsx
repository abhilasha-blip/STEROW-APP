import { fireEvent, screen, within } from '@testing-library/react-native';
import { __setBookingDetailScenario } from '@/config/bookingDetail';
import { renderDetails, sectionContent, toggleSection } from '../../../../../../test/bookingDetails';
import { resetSeeds } from '../../../../../../test/renderScreen';

afterEach(() => {
  __setBookingDetailScenario(null);
  resetSeeds([]);
});

describe('G. Service Gallery', () => {
  it('title, subtitle, "5 items", groups by service with their thumbnails; the 7-day footnote', async () => {
    await renderDetails('inService', 'gallery');
    const c = sectionContent('gallery');
    expect(c).toHaveTextContent(/^Service GalleryPhotos and videos from your vehicle service5 items/);
    expect(within(c).getByTestId('gallery-group-g1')).toHaveTextContent(/^Oil ChangeOld oil drain and new oil fill photos \/ videos\./);
    expect(within(within(c).getByTestId('gallery-group-g1')).getAllByRole('imagebutton')).toHaveLength(3);
    expect(within(within(c).getByTestId('gallery-group-g2')).getAllByRole('imagebutton')).toHaveLength(2);
    expect(within(c).getByTestId('gallery-f1-duration')).toHaveTextContent('0:15');
    expect(within(c).getByTestId('gallery-f1').props.accessibilityLabel).toBe('Video, 0:15: New engine oil (0W-30). Open');
    expect(within(c).getByTestId('gallery-f2').props.accessibilityLabel).toBe('Photo: Filling new oil. Open');
    expect(within(c).getByTestId('gallery-footnote')).toHaveTextContent('Files stay available for 7 days after upload.');
    expect(c).not.toHaveTextContent(/MB|Supports/);
  });

  it('tap opens the viewer on that file (across groups); the video page has play controls', async () => {
    await renderDetails('inService', 'gallery');
    await fireEvent.press(within(sectionContent('gallery')).getByTestId('gallery-f4'));
    expect(screen.getByTestId('media-viewer-counter')).toHaveTextContent('4 / 5');
    await fireEvent.press(screen.getByTestId('media-viewer-close'));
    await fireEvent.press(within(sectionContent('gallery')).getByTestId('gallery-f1'));
    expect(screen.getByTestId('media-viewer-counter')).toHaveTextContent('1 / 5');
    expect(screen.getByTestId('media-play-f1').props.accessibilityLabel).toBe('Play video');
    await fireEvent.press(screen.getByTestId('media-play-f1'));
    expect(screen.getByTestId('media-play-f1').props.accessibilityState).toMatchObject({ selected: true });
  });

  it('before service: empty state', async () => {
    await renderDetails('estimateSent');
    await toggleSection('gallery');
    expect(within(sectionContent('gallery')).getByTestId('gallery-empty')).toHaveTextContent('No photos or videos yet.');
  });
});
