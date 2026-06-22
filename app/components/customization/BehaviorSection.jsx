import { memo } from 'react';
import { FormLayout, Select, Checkbox, TextField, Text } from '@shopify/polaris';
import { SectionCard } from './SectionCard';

function BehaviorSectionComponent({
  config,
  expandedSections,
  toggleSection,
  updateConfig,
  PxField,
  ColorPickerField,
}) {
  const layout = config.layout;

  return (
    <>
      <SectionCard title="Preview Bar" expanded={expandedSections?.previewBar} onToggle={() => toggleSection?.('previewBar')}>
        <FormLayout>
          <Checkbox label="Show Preview Bar" checked={config.show_preview_bar !== false} onChange={(v) => updateConfig('show_preview_bar', v)} />
          {config.show_preview_bar && (
            <>
              <Checkbox label="Show sticky preview bar" checked={!!config.show_sticky_preview_bar} onChange={(v) => updateConfig('show_sticky_preview_bar', v)} />
              {PxField && <PxField label="Preview Bar Width (%)" value={config.preview_bar_width} onChange={(v) => updateConfig('preview_bar_width', v)} min={10} max={100} suffix="%" />}
              <div className="cst-grid-2">
                {ColorPickerField && <ColorPickerField label="Background" value={config.preview_bar_bg || '#fff'} onChange={(v) => updateConfig('preview_bar_bg', v)} />}
                {ColorPickerField && <ColorPickerField label="Text Color" value={config.preview_bar_text_color || '#222'} onChange={(v) => updateConfig('preview_bar_text_color', v)} />}
              </div>
              <div className="cst-grid-2">
                {PxField && <PxField label="Height" value={config.preview_bar_height || 70} onChange={(v) => updateConfig('preview_bar_height', v)} />}
                {PxField && <PxField label="Padding" value={config.preview_bar_padding || 16} onChange={(v) => updateConfig('preview_bar_padding', v)} />}
              </div>
              {layout === 'layout4' && (
                <>
                  <TextField label="Checkout Button Text" value={config.preview_checkout_btn_text || 'Proceed to Checkout'} onChange={(v) => updateConfig('preview_checkout_btn_text', v)} autoComplete="off" />
                  <div className="cst-grid-2">
                    {ColorPickerField && <ColorPickerField label="Button BG" value={config.preview_checkout_btn_bg || '#000'} onChange={(v) => updateConfig('preview_checkout_btn_bg', v)} />}
                    {ColorPickerField && <ColorPickerField label="Button Text" value={config.preview_checkout_btn_text_color || '#fff'} onChange={(v) => updateConfig('preview_checkout_btn_text_color', v)} />}
                  </div>
                </>
              )}
              <div className="cst-section-divider">
                <Text variant="headingSm" as="h6">Reset Button</Text>
              </div>
              <Checkbox label="Show Reset Button" checked={config.show_reset_btn !== false} onChange={(v) => updateConfig('show_reset_btn', v)} />
              {config.show_reset_btn !== false && (
                <>
                  <TextField label="Button Text" value={config.preview_reset_btn_text || 'Reset Combo'} onChange={(v) => updateConfig('preview_reset_btn_text', v)} autoComplete="off" />
                  <div className="cst-grid-2">
                    {ColorPickerField && <ColorPickerField label="Background" value={config.preview_reset_btn_bg || '#ff4d4d'} onChange={(v) => updateConfig('preview_reset_btn_bg', v)} />}
                    {ColorPickerField && <ColorPickerField label="Text Color" value={config.preview_reset_btn_text_color || '#fff'} onChange={(v) => updateConfig('preview_reset_btn_text_color', v)} />}
                  </div>
                </>
              )}
            </>
          )}
        </FormLayout>
      </SectionCard>

      <SectionCard title="Variant Selector" expanded={expandedSections.variants} onToggle={() => toggleSection('variants')}>
        <FormLayout>
          <Checkbox label="Show quantity selector" checked={!!config.show_quantity_selector} onChange={(v) => updateConfig('show_quantity_selector', v)} />
          <Select
            label="Preview Icon Visibility"
            options={[
              { label: 'Static (always visible)', value: 'static' },
              { label: 'On Hover', value: 'hover' },
            ]}
            value={config.preview_icon_visibility || 'static'}
            onChange={(v) => updateConfig('preview_icon_visibility', v)}
          />
          <div className="cst-grid-2">
            {ColorPickerField && <ColorPickerField label="Variant Select BG" value={config.variant_select_bg || '#f9f9f9'} onChange={(v) => updateConfig('variant_select_bg', v)} />}
            {ColorPickerField && <ColorPickerField label="Border Color" value={config.variant_select_border_color || '#e0e0e0'} onChange={(v) => updateConfig('variant_select_border_color', v)} />}
          </div>
          <div className="cst-grid-2">
            {ColorPickerField && <ColorPickerField label="Text Color" value={config.variant_select_text_color || '#333'} onChange={(v) => updateConfig('variant_select_text_color', v)} />}
            {PxField && <PxField label="Border Radius" value={config.variant_select_border_radius || 8} onChange={(v) => updateConfig('variant_select_border_radius', v)} />}
          </div>
        </FormLayout>
      </SectionCard>

      <SectionCard title="Buttons" expanded={expandedSections.buttons} onToggle={() => toggleSection?.('buttons')}>
        <FormLayout>
          {/* Add to Cart */}
          <Text variant="headingSm" as="h6">Add to Cart Button</Text>
          <TextField label="Text" value={config.add_btn_text || 'Add'} onChange={(v) => updateConfig('add_btn_text', v)} autoComplete="off" />
          <div className="cst-grid-2">
            {ColorPickerField && <ColorPickerField label="Background" value={config.add_btn_bg || '#000'} onChange={(v) => updateConfig('add_btn_bg', v)} />}
            {ColorPickerField && <ColorPickerField label="Text Color" value={config.add_btn_text_color || '#fff'} onChange={(v) => updateConfig('add_btn_text_color', v)} />}
          </div>
          <div className="cst-grid-2">
            {PxField && <PxField label="Font Size" value={config.add_btn_font_size || 14} onChange={(v) => updateConfig('add_btn_font_size', v)} />}
            {PxField && <PxField label="Border Radius" value={config.add_btn_border_radius || 8} onChange={(v) => updateConfig('add_btn_border_radius', v)} />}
          </div>
          <Select label="Font Weight" options={[{ label: 'Normal', value: '400' }, { label: 'Medium', value: '500' }, { label: 'Semi-Bold', value: '600' }, { label: 'Bold', value: '700' }]} value={String(config.add_btn_font_weight || '600')} onChange={(v) => updateConfig('add_btn_font_weight', v)} />

          {/* Product Add Button */}
          <div className="cst-section-divider">
            <Text variant="headingSm" as="h6">Product Add Button</Text>
          </div>
          <TextField label="Text" value={config.product_add_btn_text || 'Add'} onChange={(v) => updateConfig('product_add_btn_text', v)} autoComplete="off" />
          <div className="cst-grid-2">
            {ColorPickerField && <ColorPickerField label="Background" value={config.product_add_btn_color || '#000'} onChange={(v) => updateConfig('product_add_btn_color', v)} />}
            {ColorPickerField && <ColorPickerField label="Text Color" value={config.product_add_btn_text_color || '#fff'} onChange={(v) => updateConfig('product_add_btn_text_color', v)} />}
          </div>
          <div className="cst-grid-2">
            {PxField && <PxField label="Font Size" value={config.product_add_btn_font_size || 14} onChange={(v) => updateConfig('product_add_btn_font_size', v)} />}
            <Select label="Font Weight" options={[{ label: 'Normal', value: '400' }, { label: 'Medium', value: '500' }, { label: 'Semi-Bold', value: '600' }, { label: 'Bold', value: '700' }]} value={String(config.product_add_btn_font_weight || '600')} onChange={(v) => updateConfig('product_add_btn_font_weight', v)} />
          </div>

          {/* Buy Now Button */}
          <div className="cst-section-divider">
            <Text variant="headingSm" as="h6">Buy Now Button</Text>
          </div>
          <Checkbox label="Show Buy Now Button" checked={config.show_buy_btn !== false} onChange={(v) => updateConfig('show_buy_btn', v)} />
          {config.show_buy_btn !== false && (
            <>
              <TextField label="Text" value={config.buy_btn_text || 'Buy Now'} onChange={(v) => updateConfig('buy_btn_text', v)} autoComplete="off" />
              <div className="cst-grid-2">
                {ColorPickerField && <ColorPickerField label="Background" value={config.buy_btn_color || '#000'} onChange={(v) => updateConfig('buy_btn_color', v)} />}
                {ColorPickerField && <ColorPickerField label="Text Color" value={config.buy_btn_text_color || '#fff'} onChange={(v) => updateConfig('buy_btn_text_color', v)} />}
              </div>
              <div className="cst-grid-2">
                {PxField && <PxField label="Font Size" value={config.buy_btn_font_size || 14} onChange={(v) => updateConfig('buy_btn_font_size', v)} />}
                <Select label="Font Weight" options={[{ label: 'Normal', value: '400' }, { label: 'Medium', value: '500' }, { label: 'Semi-Bold', value: '600' }, { label: 'Bold', value: '700' }]} value={String(config.buy_btn_font_weight || '600')} onChange={(v) => updateConfig('buy_btn_font_weight', v)} />
              </div>
            </>
          )}

          {/* Checkout Button */}
          <div className="cst-section-divider">
            <Text variant="headingSm" as="h6">Checkout Button</Text>
          </div>
          <TextField label="Text" value={config.checkout_btn_text || 'Proceed to Checkout'} onChange={(v) => updateConfig('checkout_btn_text', v)} autoComplete="off" />
          <div className="cst-grid-2">
            {ColorPickerField && <ColorPickerField label="Background" value={config.checkout_btn_bg || '#000'} onChange={(v) => updateConfig('checkout_btn_bg', v)} />}
            {ColorPickerField && <ColorPickerField label="Text Color" value={config.checkout_btn_text_color || '#fff'} onChange={(v) => updateConfig('checkout_btn_text_color', v)} />}
          </div>
        </FormLayout>
      </SectionCard>
    </>
  );
}

export const BehaviorSection = memo(BehaviorSectionComponent);
