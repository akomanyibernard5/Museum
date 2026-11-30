import '@cloudscape-design/global-styles/index.css';
import { applyTheme } from '@cloudscape-design/components/theming';
import { applyMode, Mode } from '@cloudscape-design/global-styles';

/**
 * The interface uses AWS Cloudscape components in dark mode. A light theme on
 * top swaps Cloudscape's default blue for the museum's warm charcoal and gold,
 * so its panels sit well over the 3D halls.
 *
 * Only the HTML interface uses Cloudscape. The 3D world stays Three.js.
 */
applyMode(Mode.Dark);

const GOLD = '#c8a96a';
const GOLD_HOVER = '#dcc08a';
const GOLD_ACTIVE = '#b3945a';
const INK = '#16130f';

applyTheme({
  theme: {
    tokens: {
      colorBackgroundContainerContent: '#191612',
      colorBackgroundContainerHeader: '#191612',
      colorBackgroundPopover: '#1f1b17',
      colorBackgroundDropdownItemDefault: '#1f1b17',
      colorBorderPopover: '#4a4137',
      colorBorderDividerDefault: '#3a332b',
      colorBorderContainerTop: '#3a332b',

      colorTextAccent: GOLD,
      colorTextLinkDefault: GOLD_HOVER,
      colorTextLinkHover: '#f0dcae',
      colorTextInteractiveHover: '#f4efe6',
      colorBorderItemFocused: GOLD_HOVER,

      colorBackgroundButtonPrimaryDefault: GOLD,
      colorBackgroundButtonPrimaryHover: GOLD_HOVER,
      colorBackgroundButtonPrimaryActive: GOLD_ACTIVE,
      colorTextButtonPrimaryDefault: INK,
      colorTextButtonPrimaryHover: INK,
      colorTextButtonPrimaryActive: INK,

      colorBorderButtonNormalDefault: '#8f7a55',
      colorBorderButtonNormalHover: GOLD_HOVER,
      colorBorderButtonNormalActive: GOLD,
      colorTextButtonNormalDefault: '#ead7ad',
      colorTextButtonNormalHover: '#f7ead0',
      colorTextButtonNormalActive: '#f7ead0',
      colorBackgroundButtonNormalHover: 'rgba(200, 169, 106, 0.12)',
      colorBackgroundButtonNormalActive: 'rgba(200, 169, 106, 0.2)',

      colorBackgroundControlChecked: GOLD,
      colorBackgroundSegmentActive: GOLD,
      colorBackgroundSegmentDefault: '#191612',
      colorBackgroundSegmentHover: '#2a241e',
      colorTextSegmentActive: INK,
      colorBackgroundSliderRangeDefault: GOLD,
      colorBackgroundSliderRangeActive: GOLD_HOVER,
      colorBackgroundSliderHandleDefault: GOLD,
      colorBackgroundSliderHandleActive: GOLD_HOVER,
      colorBackgroundItemSelected: 'rgba(200, 169, 106, 0.14)',
    },
  },
});
