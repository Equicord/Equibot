import { MessageComponent, Util } from "oceanic.js";

import { childrenToArray } from "./utils";

export const COLLAPSIBLE_COMPONENT_TYPE = 24 as const;

export interface CollapsibleItemComponent {
    label: string;
    description?: string;
    expanded?: boolean;
    components: MessageComponent[];
}

export interface CollapsibleComponent {
    type: typeof COLLAPSIBLE_COMPONENT_TYPE;
    id?: number;
    items: CollapsibleItemComponent[];
}

export interface CollapsibleProps {
    id?: number;
    children: CollapsibleItemComponent | CollapsibleItemComponent[];
}

export interface CollapsibleItemProps {
    label: string;
    description?: string;
    expanded?: boolean;
    children: MessageComponent | MessageComponent[];
}

export function Collapsible({ children, ...props }: CollapsibleProps): MessageComponent {
    return {
        type: COLLAPSIBLE_COMPONENT_TYPE,
        items: childrenToArray(children),
        ...props
    } as unknown as MessageComponent;
}

export function CollapsibleItem({ children, ...props }: CollapsibleItemProps): CollapsibleItemComponent {
    return {
        ...props,
        components: childrenToArray(children)
    };
}

// you should remove this shim once oceanic.js natively supports component types collapsible 24.
const utilProto = Util.prototype as unknown as {
    __collapsiblePatched?: boolean;
    componentToRaw(component: any): any;
    componentToParsed(component: any): any;
};

if (!utilProto.__collapsiblePatched) {
    utilProto.__collapsiblePatched = true;

    const origToRaw = utilProto.componentToRaw;
    utilProto.componentToRaw = function (component: any) {
        if (component?.type === COLLAPSIBLE_COMPONENT_TYPE) {
            return {
                type: COLLAPSIBLE_COMPONENT_TYPE,
                id: component.id,
                items: component.items.map((item: any) => ({
                    label: item.label,
                    description: item.description,
                    expanded: item.expanded,
                    components: item.components.map((c: any) => this.componentToRaw(c))
                }))
            };
        }
        if (component?.type === 17) {
            return {
                accent_color: component.accentColor,
                components: component.components.map((c: any) => this.componentToRaw(c)),
                spoiler: component.spoiler,
                type: component.type
            };
        }
        return origToRaw.call(this, component);
    };

    const origToParsed = utilProto.componentToParsed;
    utilProto.componentToParsed = function (component: any) {
        if (component?.type === COLLAPSIBLE_COMPONENT_TYPE) {
            return {
                type: COLLAPSIBLE_COMPONENT_TYPE,
                id: component.id,
                items: component.items.map((item: any) => ({
                    label: item.label,
                    description: item.description ?? undefined,
                    expanded: item.expanded,
                    components: item.components.map((c: any) => this.componentToParsed(c))
                }))
            };
        }
        if (component?.type === 17) {
            return {
                accentColor: component.accent_color,
                components: component.components.map((c: any) => this.componentToParsed(c)),
                spoiler: component.spoiler,
                type: component.type
            };
        }
        return origToParsed.call(this, component);
    };
}
