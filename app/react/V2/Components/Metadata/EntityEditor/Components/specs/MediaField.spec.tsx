/**
 * @jest-environment jsdom
 */
/* eslint-disable react/no-multi-comp, react/jsx-props-no-spreading, no-param-reassign */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import { MediaField } from '../MediaField.js';

const mockSeekTo = jest.fn();
const mockGetCurrentTime = jest.fn(() => 125);

jest.mock('#app/I18N/index.js', () => ({
  Translate: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  t: (_context: string, key: string) => key,
}));

jest.mock('#V2/Components/UI/index.js', () => ({
  Button: ({
    children,
    onClick,
    disabled,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    disabled?: boolean;
  }) => (
    <button type="button" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  ),
  MediaPlayer: ({
    playerRef,
    playing,
    width,
  }: {
    playerRef?: React.MutableRefObject<{
      seekTo: typeof mockSeekTo;
      getCurrentTime: typeof mockGetCurrentTime;
    } | null>;
    playing?: boolean;
    width?: number | string;
  }) => {
    if (playerRef) {
      playerRef.current = { seekTo: mockSeekTo, getCurrentTime: mockGetCurrentTime };
    }

    return (
      <div
        data-testid="media-player"
        data-playing={playing ? 'true' : 'false'}
        data-width={width}
      />
    );
  },
}));

jest.mock('../MediaPickerModal', () => ({
  MediaPickerModal: ({
    isOpen,
    onSelect,
  }: {
    isOpen: boolean;
    onSelect: (url: string, file?: File) => void;
  }) =>
    isOpen ? (
      <button type="button" onClick={() => onSelect('/api/files/other.mp4')}>
        pick other
      </button>
    ) : null,
}));

type FormValues = { media: string };

const mediaWithTimelink = '(/api/files/video.mp4, {"timelinks":{"00:01:02":"intro"}})';

const expectNumberTimeField = (field: HTMLElement, max?: string) => {
  expect(field).toHaveAttribute('type', 'number');
  expect(field).toHaveAttribute('step', '1');
  if (max) expect(field).toHaveAttribute('max', max);
};

const Harness = ({
  defaultValue,
  disabled,
  mode = 'media',
}: {
  defaultValue: string;
  disabled?: boolean;
  mode?: 'media' | 'image';
}) => {
  const form = useForm<FormValues>({ defaultValues: { media: defaultValue } });

  return (
    <FormProvider {...form}>
      <MediaField
        context="Template"
        label="Video"
        field="media"
        mode={mode}
        disabled={disabled}
        attachments={[]}
        pendingAttachments={[]}
        entitySharedId="entity1"
        onRegisterPendingAttachment={jest.fn()}
        onRemovePendingAttachment={jest.fn()}
      />
      <output data-testid="form-value">{form.watch('media')}</output>
    </FormProvider>
  );
};

describe('MediaField timelinks', () => {
  beforeEach(() => {
    mockSeekTo.mockClear();
    mockGetCurrentTime.mockClear();
    mockGetCurrentTime.mockReturnValue(125);
  });

  it('sizes the player to the field', () => {
    render(<Harness defaultValue="/api/files/video.mp4" />);

    expect(screen.getByText('Video')).toHaveClass('text-sm', 'font-semibold', 'text-ink');
    expect(screen.getByText('Timelinks')).toHaveClass(
      'text-xs',
      'font-medium',
      'text-ink-secondary'
    );
    expect(screen.getByTestId('media-player')).toHaveAttribute('data-width', '100%');
  });

  it('renders time inputs as number fields with step 1', () => {
    render(<Harness defaultValue={mediaWithTimelink} />);

    expectNumberTimeField(screen.getByLabelText('Hours'));
    expectNumberTimeField(screen.getByLabelText('Minutes'), '59');
    expectNumberTimeField(screen.getByLabelText('Seconds'), '59');
  });

  it('adds a timelink from the player current time', () => {
    render(<Harness defaultValue="/api/files/video.mp4" />);

    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(mockGetCurrentTime).toHaveBeenCalled();
    expect(screen.getByTestId('form-value')).toHaveTextContent(
      '(/api/files/video.mp4, {"timelinks":{"00:02:05":""}})'
    );
  });

  it('allows editing existing timelink times on blur', () => {
    render(<Harness defaultValue={mediaWithTimelink} />);

    const minutes = screen.getByLabelText('Minutes');
    fireEvent.change(minutes, { target: { value: '7' } });
    fireEvent.blur(minutes);

    expect(screen.getByTestId('form-value')).toHaveTextContent(
      '(/api/files/video.mp4, {"timelinks":{"00:07:02":"intro"}})'
    );
  });

  it('limits the label to 40 characters', () => {
    render(<Harness defaultValue={mediaWithTimelink} />);

    expect(screen.getByPlaceholderText('Label')).toHaveAttribute('maxLength', '40');
  });

  it('seeks and starts playback when clicking play on a timelink', () => {
    render(<Harness defaultValue={mediaWithTimelink} />);

    fireEvent.click(screen.getByRole('button', { name: '00:01:02' }));

    expect(mockSeekTo).toHaveBeenCalledWith(62, 'seconds');
    expect(screen.getByTestId('media-player')).toHaveAttribute('data-playing', 'true');
  });

  it('drops timelinks when the media file is changed', async () => {
    render(<Harness defaultValue={mediaWithTimelink} />);

    fireEvent.click(screen.getByRole('button', { name: 'Change' }));
    fireEvent.click(screen.getByRole('button', { name: 'pick other' }));

    expect(await screen.findByTestId('form-value')).toHaveTextContent(/^\/api\/files\/other\.mp4$/);
    expect(screen.queryByDisplayValue('intro')).not.toBeInTheDocument();
  });

  it('clears image and media values', () => {
    const { unmount } = render(<Harness defaultValue="/api/files/photo.jpg" mode="image" />);

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByTestId('form-value')).toHaveTextContent('');
    unmount();

    render(<Harness defaultValue="/api/files/video.mp4" />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByTestId('form-value')).toHaveTextContent('');
  });

  it('shows no clear control when media is empty or disabled', () => {
    const { unmount } = render(<Harness defaultValue="" />);

    expect(screen.getByRole('button', { name: 'Choose' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
    unmount();

    render(<Harness defaultValue="/api/files/video.mp4" disabled />);
    expect(screen.queryByRole('button', { name: 'Clear' })).not.toBeInTheDocument();
  });
});
