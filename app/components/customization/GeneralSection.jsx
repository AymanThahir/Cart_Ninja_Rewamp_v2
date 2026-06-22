import { memo, useState } from 'react';
import { FormLayout, TextField, Checkbox, Text, Tooltip, Button, Icon } from '@shopify/polaris';
import { MagicIcon, DragHandleIcon, PlusIcon, DeleteIcon } from '@shopify/polaris-icons';
import { SectionCard } from './SectionCard';
import { CollectionPicker } from './CollectionPicker';
import { ImageUploadField } from './ImageUploadField';

const STEP_SUFFIXES = ['title', 'subtitle', 'collection', 'limit'];
const MAX_STEPS = 8;

// Build a patch that removes step `removeIdx` (1-based) by shifting the rest up.
function buildRemoveStepPatch(config, count, removeIdx) {
  const patch = {};
  let newIdx = 1;
  for (let oldIdx = 1; oldIdx <= count; oldIdx++) {
    if (oldIdx === removeIdx) continue;
    STEP_SUFFIXES.forEach((suf) => {
      patch[`step_${newIdx}_${suf}`] = config[`step_${oldIdx}_${suf}`];
    });
    newIdx++;
  }
  // Clear the now-unused last slot.
  STEP_SUFFIXES.forEach((suf) => { patch[`step_${count}_${suf}`] = ''; });
  patch.max_selections = Math.max(1, count - 1);
  return patch;
}

// Reorders a set of keyed fields (e.g. step_1_title…) when a row is dragged.
function buildReorderPatch(config, prefix, suffixes, count, from, to) {
  const order = Array.from({ length: count }, (_, i) => i + 1);
  const [moved] = order.splice(from, 1);
  order.splice(to, 0, moved);
  const patch = {};
  order.forEach((oldIdx, i) => {
    const newIdx = i + 1;
    suffixes.forEach((suf) => {
      const key = suf ? `${prefix}${newIdx}_${suf}` : `${prefix}${newIdx}`;
      const srcKey = suf ? `${prefix}${oldIdx}_${suf}` : `${prefix}${oldIdx}`;
      patch[key] = config[srcKey];
    });
  });
  return patch;
}

function GeneralSectionComponent({
  config,
  collections,
  updateConfig,
  applyConfigPatch,
  expanded,
  onToggle,
  expanded2,
  onToggle2,
  stepErrors,
  maxProductsError,
  stepFieldAiLoading,
  generateStepFieldSuggestion,
}) {
  const layout = config.layout;
  const [dragIndex, setDragIndex] = useState(null);

  const onDrop = (prefix, suffixes, count, to) => {
    if (dragIndex == null || dragIndex === to) { setDragIndex(null); return; }
    applyConfigPatch?.(buildReorderPatch(config, prefix, suffixes, count, dragIndex, to));
    setDragIndex(null);
  };

  if (layout === 'layout1') {
    const numSteps = Number(config.max_selections || 3);
    return (
      <SectionCard
        title="Steps & Collections"
        expanded={expanded}
        onToggle={onToggle}
        badge={`${numSteps} steps`}
      >
        <FormLayout>
          <div className="cst-bundle-rule-box">
            <Text variant="bodyMd" as="p" fontWeight="bold">Bundle Rule</Text>
            <Text variant="bodySm" as="p" tone="subdued">
              Each collection is one choice your customer makes. Start with one and add more whenever you like.
            </Text>
            <TextField
              label="Max products a customer can add"
              type="number"
              value={String(config.max_products || 5)}
              onChange={(v) => { updateConfig('max_products', Math.max(1, Number(v))); }}
              autoComplete="off"
              error={maxProductsError}
              helpText="The total number of items allowed across all collections."
            />
          </div>
          {[...Array(numSteps)].map((_, index) => {
            const step = index + 1;
            return (
              <div
                key={step}
                data-step={step}
                className={`cst-step-block${dragIndex === index ? ' cst-dragging' : ''}`}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => onDrop('step_', ['title', 'subtitle', 'collection', 'limit'], numSteps, index)}
              >
                <div className="cst-drag-row" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="cst-drag-handle" title="Drag to reorder">
                    <Icon source={DragHandleIcon} tone="subdued" />
                  </span>
                  <Text variant="bodyMd" as="p" fontWeight="bold">Collection {step}</Text>
                  {numSteps > 1 && (
                    <span style={{ marginLeft: 'auto' }}>
                      <Button
                        size="micro"
                        icon={DeleteIcon}
                        tone="critical"
                        variant="tertiary"
                        accessibilityLabel={`Remove collection ${step}`}
                        onClick={() => applyConfigPatch?.(buildRemoveStepPatch(config, numSteps, step))}
                      />
                    </span>
                  )}
                </div>
                <div className="cst-step-fields">
                  <TextField
                    label="Title"
                    value={config[`step_${step}_title`] || ''}
                    onChange={(v) => updateConfig(`step_${step}_title`, v)}
                    autoComplete="off"
                    placeholder={`e.g. ${step === 1 ? 'Cleanser' : step === 2 ? 'Toner' : 'Product'}`}
                    connectedRight={
                      <Tooltip content="Generate text">
                        <Button
                          size="slim"
                          variant="secondary"
                          icon={MagicIcon}
                          accessibilityLabel="Generate title text"
                          className="cst-ai-btn"
                          loading={!!stepFieldAiLoading[`${step}_title`]}
                          onClick={() => generateStepFieldSuggestion(step, 'title')}
                        />
                      </Tooltip>
                    }
                  />
                  <TextField
                    label="Subtitle"
                    value={config[`step_${step}_subtitle`] || ''}
                    onChange={(v) => updateConfig(`step_${step}_subtitle`, v)}
                    autoComplete="off"
                    placeholder="e.g. Select one"
                    connectedRight={
                      <Tooltip content="Generate text">
                        <Button
                          size="slim"
                          variant="secondary"
                          icon={MagicIcon}
                          accessibilityLabel="Generate subtitle text"
                          className="cst-ai-btn"
                          loading={!!stepFieldAiLoading[`${step}_subtitle`]}
                          onClick={() => generateStepFieldSuggestion(step, 'subtitle')}
                        />
                      </Tooltip>
                    }
                  />
                  <CollectionPicker
                    label="Collection"
                    collections={collections}
                    value={config[`step_${step}_collection`] || ''}
                    onChange={(v) => updateConfig(`step_${step}_collection`, v)}
                    error={stepErrors?.[`step_${step}_collection`]}
                  />
                  <TextField
                    label="Items a customer can pick from this collection"
                    type="number"
                    value={config[`step_${step}_limit`] == null ? '' : String(config[`step_${step}_limit`])}
                    onChange={(v) => updateConfig(`step_${step}_limit`, v === '' ? '' : Math.max(1, Number(v)))}
                    autoComplete="off"
                    placeholder="Unlimited"
                    helpText="Leave blank for unlimited"
                  />
                  <div style={{ marginTop: 6 }}>
                    <Button
                      size="slim"
                      icon={PlusIcon}
                      variant="tertiary"
                      onClick={() => {
                        const cur = Number(config[`step_${step}_limit`]) || 1;
                        updateConfig(`step_${step}_limit`, cur + 1);
                      }}
                    >
                      Add item
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}

          <div style={{ marginTop: 4 }}>
            <Button
              fullWidth
              icon={PlusIcon}
              variant="secondary"
              disabled={numSteps >= MAX_STEPS}
              onClick={() => updateConfig('max_selections', Math.min(MAX_STEPS, numSteps + 1))}
            >
              {numSteps >= MAX_STEPS ? `Maximum ${MAX_STEPS} collections` : 'Add collection'}
            </Button>
          </div>
        </FormLayout>
      </SectionCard>
    );
  }

  if (layout === 'layout2') {
    return (
      <SectionCard
        title="Collections (Switching Tabs)"
        expanded={expanded}
        onToggle={onToggle}
        badge={`${config.tab_count || 4} tabs`}
      >
        <FormLayout>
          <div className="cst-bundle-rule-box">
            <Text variant="bodyMd" as="p" fontWeight="bold">Bundle Rule</Text>
            <TextField
              label="Combo Size (Number of Collections)"
              type="number"
              value={String(config.tab_count || 4)}
              onChange={(v) => updateConfig('tab_count', Math.max(1, Number(v)))}
              autoComplete="off"
            />
            <TextField
              label="Total Products Customer Can Add"
              type="number"
              value={String(config.max_products || 5)}
              onChange={(v) => { updateConfig('max_products', Math.max(1, Number(v))); }}
              autoComplete="off"
              error={maxProductsError}
            />
          </div>
          <div className="cst-inline-group">
            <Checkbox
              label="Show 'All' Tab"
              checked={!!config.show_tab_all}
              onChange={(v) => updateConfig('show_tab_all', v)}
            />
            <TextField
              label="First Tab Label"
              value={config.tab_all_label || 'Collections'}
              onChange={(v) => updateConfig('tab_all_label', v)}
              autoComplete="off"
            />
          </div>
          <Text as="p" variant="bodyXs" tone="subdued">Drag tabs to reorder them.</Text>
          <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {[...Array(config.tab_count || 4)].map((_, index) => {
              const i = index + 1;
              return (
                <div
                  key={i}
                  className={`cst-tab-reorder${dragIndex === index ? ' cst-dragging' : ''}`}
                  draggable
                  onDragStart={() => setDragIndex(index)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => onDrop('col_', ['', 'limit', 'title'], config.tab_count || 4, index)}
                >
                  <span className="cst-drag-handle" title="Drag to reorder">
                    <Icon source={DragHandleIcon} tone="subdued" />
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <CollectionPicker
                      label={`Collection ${i}`}
                      collections={collections}
                      value={config[`col_${i}`] || ''}
                      onChange={(v) => updateConfig(`col_${i}`, v)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </FormLayout>
      </SectionCard>
    );
  }

  if (layout === 'layout3') {
    return (
      <>
        <SectionCard
          title="Hero Deal Card"
          expanded={expanded}
          onToggle={onToggle}
        >
          <FormLayout>
            <Checkbox
              label="Show Deal of the Day"
              checked={config.show_hero !== false}
              onChange={(v) => updateConfig('show_hero', v)}
            />
            {config.show_hero !== false && (
              <>
                <ImageUploadField label="Hero Image" value={config.hero_image_url || ''} onChange={(v) => updateConfig('hero_image_url', v)} placeholder="https://example.com/image.jpg" />
                <TextField label="Hero Title" value={config.hero_title || 'Mega Breakfast Bundle'} onChange={(v) => updateConfig('hero_title', v)} autoComplete="off" />
                <TextField label="Hero Subtitle" value={config.hero_subtitle || 'Milk, Bread, Eggs, Cereal & Juice'} onChange={(v) => updateConfig('hero_subtitle', v)} autoComplete="off" />
                <div className="cst-grid-2">
                  <TextField label="Hero Price" value={config.hero_price || '$14.99'} onChange={(v) => updateConfig('hero_price', v)} autoComplete="off" />
                  <TextField label="Compare Price" value={config.hero_compare_price || '$24.50'} onChange={(v) => updateConfig('hero_compare_price', v)} autoComplete="off" />
                </div>
                <TextField label="Button Text" value={config.hero_btn_text || 'Add to Cart - Save 38%'} onChange={(v) => updateConfig('hero_btn_text', v)} autoComplete="off" />
              </>
            )}
          </FormLayout>
        </SectionCard>

        <SectionCard title="Pricing & Discounts" expanded={expanded2} onToggle={onToggle2}>
          <FormLayout>
            <div className="cst-bundle-rule-box">
              <Text variant="bodyMd" as="p" fontWeight="bold">Bundle Rule</Text>
              <TextField label="Number of Categories" type="number" value={String(config.col_count || 4)} onChange={(v) => updateConfig('col_count', Math.max(1, Number(v)))} autoComplete="off" />
              <TextField label="Total Products" type="number" value={String(config.max_products || 5)} onChange={(v) => { updateConfig('max_products', Math.max(1, Number(v))); }} autoComplete="off" error={maxProductsError} />
            </div>
            <div className="cst-row">
              {[...Array(config.col_count || 4)].map((_, index) => {
                const i = index + 1;
                return (
                  <CollectionPicker
                    key={i}
                    label={`Category ${i}`}
                    collections={collections}
                    value={config[`col_${i}`] || ''}
                    onChange={(v) => updateConfig(`col_${i}`, v)}
                  />
                );
              })}
            </div>
          </FormLayout>
        </SectionCard>
      </>
    );
  }

  return (
    <SectionCard title="Bundle Rule" expanded={expanded} onToggle={onToggle}>
      <FormLayout>
        <div className="cst-bundle-rule-box">
          <TextField label="Combo Size" type="number" value={String(config.combo_size || 1)} onChange={(v) => updateConfig('combo_size', Math.max(1, Number(v)))} autoComplete="off" />
          <TextField label="Total Products" type="number" value={String(config.max_products || 5)} onChange={(v) => { updateConfig('max_products', Math.max(1, Number(v))); }} autoComplete="off" error={maxProductsError} />
        </div>
        <CollectionPicker
          label="Select Collection"
          collections={collections}
          value={config.collection_handle || ''}
          onChange={(v) => updateConfig('collection_handle', v)}
        />
      </FormLayout>
    </SectionCard>
  );
}

export const GeneralSection = memo(GeneralSectionComponent);
