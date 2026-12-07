"use client";

import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp, type LucideIcon } from "lucide-react";
import { Fragment } from "react";

type Option = {
  value: string;
  label: string;
  hint?: string;
  separator?: boolean;
  icon?: LucideIcon;
};

export function SelectField({ id, label, value, options, onChange, icon: Icon }: {
  id?: string;
  label: string;
  value: string;
  options: readonly Option[];
  onChange: (value: string) => void;
  icon?: LucideIcon;
}) {
  return (
    <Select.Root value={value} onValueChange={onChange}>
      <Select.Trigger className="select-trigger" id={id} aria-label={label}>
        {Icon && <Icon size={16} aria-hidden />}
        <span className="select-value"><Select.Value /></span>
        <Select.Icon asChild><ChevronDown size={15} aria-hidden /></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="select-menu" position="popper" sideOffset={6} collisionPadding={10}>
          <Select.ScrollUpButton className="select-scroll"><ChevronUp size={16} aria-hidden /></Select.ScrollUpButton>
          <Select.Viewport className="select-viewport">
            {options.map(({ value: option, label: text, hint, separator, icon: OptionIcon }) => (
              <Fragment key={option}>
                {separator && <Select.Separator className="select-separator" />}
                <Select.Item className="select-item" value={option}>
                  {OptionIcon && <OptionIcon size={16} aria-hidden />}
                  <span>
                    <Select.ItemText>{text}</Select.ItemText>
                    {hint && <small className="select-hint">{hint}</small>}
                  </span>
                  <Select.ItemIndicator className="select-indicator"><Check size={16} aria-hidden /></Select.ItemIndicator>
                </Select.Item>
              </Fragment>
            ))}
          </Select.Viewport>
          <Select.ScrollDownButton className="select-scroll"><ChevronDown size={16} aria-hidden /></Select.ScrollDownButton>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
