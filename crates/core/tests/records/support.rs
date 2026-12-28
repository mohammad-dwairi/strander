use strander_core::foundation::values::Id;

/// An id that says which one it is by its end.
pub fn id(last: usize) -> Id {
    Id::parse(&format!("0193b5e2-7c4a-7d3e-9f21-{last:012x}")).unwrap()
}
