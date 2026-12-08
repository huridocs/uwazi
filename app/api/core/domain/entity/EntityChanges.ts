type EntityChangesProps = {
  sharedId: string;
  title: boolean;
  icon: boolean;
  template: boolean;
  /** Ids of the properties whose value changed in at least one language. */
  propertyIds: string[];
};

/**
 * What changed in one entity, as far as the entities referencing it are concerned. A referencer
 * keeps a copy of the referenced entity's title, icon, and the value of the one property its
 * relationship inherits (see `Entity.denormalizeRelationshipValue`); nothing else.
 */
class EntityChanges {
  constructor(private readonly props: EntityChangesProps) {}

  get sharedId() {
    return this.props.sharedId;
  }

  get propertyIds(): readonly string[] {
    return this.props.propertyIds;
  }

  /** Whether a referencer's copy can be stale: the template decides which property it inherits. */
  affectsReferencers(inheritedPropertyIds: ReadonlySet<string>): boolean {
    const { title, icon, template, propertyIds } = this.props;
    return title || icon || template || propertyIds.some(id => inheritedPropertyIds.has(id));
  }

  get asDTO(): EntityChangesProps {
    return { ...this.props, propertyIds: [...this.props.propertyIds] };
  }
}

export { EntityChanges };
export type { EntityChangesProps };
