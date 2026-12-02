## Litter

Litter is state that a component shares with its descendants. It is the scoped version of [Herd](Component_data/Herd):
a Herd is global, a Litter is visible only in the part of the component tree below the component that created it.

Use it when a group of nested components needs the same data, but you do not want every other component
in the application to see it (for example a form that hands its values to the fields inside it).

### Creating a Litter

Use `$L` (reactive at the top level) or `$$L` (reactive at all depths) in the script of the component that owns the data.
The syntax is the same as for [State](Component_data/State):

```javascript
$L.theme = $$("orange");
$$L.form = $$({ name: "", size: 10 });
```

The value belongs to the component that ran this code. That component and everything rendered below it can read it.
Create the value in the script of the owner. The script of a component runs before its descendants are mounted, so they find it there.

### Reading and writing

A descendant reads and writes the same names:

```javascript
console.log($L.theme); // "orange"
$L.theme = "blue";
$$L.form.size++;
```

A read looks at the component itself, then at its parent, and so on up the tree, and uses the nearest component that has this name.
If no component above has it, the read returns `undefined` and the reader is not notified when the owner creates the value later, so create it in the owner script before descendants read it.
"Above" follows where a component is written in the template: slot content belongs to the component whose template contains it, not to the element it is rendered inside.

A write goes to the same nearest owner. Writing a name that no component above has creates it in the writing component.
The names that every JavaScript object has (such as `constructor` or `toString`) cannot be used: assigning one throws a `TypeError`.

A `$$(...)` initial value is ignored when the name already exists, so a descendant (or the owner when its script runs again) never resets the value.

### Reactivity

Unlike a Herd, a Litter needs no `observe` call. A component that reads a Litter value re-renders when that value changes,
and `$reason.name` is `litterUpdate` in that run. As with `$P`, a script that writes a value it has read re-renders its own component, so guard such a write with a condition.

### Scope

- Components outside the subtree of the owner do not see the value.
- Two components of the same kind in different branches have separate Litters, even when they use the same names.
  A write in one branch is not visible in the other.
- A Litter is stored on the owner component, like its state. It is gone when that component is discarded (for example on navigation), and it survives if the same element is only moved in the DOM.
- A Herd stays global. Use `$H`/`$$H` for data that the whole application shares, and call `observe` to re-render on change.
- `RenderIf` conditions can read `$P` and `H$` values. They cannot read a Litter.

### `$L` and `$$L`

Both use the same data, as `$H` and `$$H` do. Only the way a value is created matters: `$L` makes it reactive at the top level and `$$L` makes it reactive at all depths.
