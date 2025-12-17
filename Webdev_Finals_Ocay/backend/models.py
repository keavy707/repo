from typing import Optional, List
from sqlmodel import SQLModel, Field, Relationship

# Link table for the many-to-many relationship (Post Likes)
class PostLikeLink(SQLModel, table=True):
    user_email: Optional[str] = Field(default=None, primary_key=True, foreign_key="user.email")
    post_id: Optional[str] = Field(default=None, primary_key=True, foreign_key="post.id")

class User(SQLModel, table=True):
    # Email is the unique identifier (primary key)
    email: str = Field(primary_key=True, index=True)
    name: str
    password: str 
    bio: Optional[str] = None
    created_at: int 

    # Relationships
    # 1. CASCADE for Posts (One-to-Many) - This should be correct
    posts: List["Post"] = Relationship(
        back_populates="author",
        sa_relationship_kwargs={"cascade": "all, delete-orphan"} 
    )
    
    # 2. CASCADE for Likes (Many-to-Many Link) - MUST include single_parent=True
    liked_posts: List["Post"] = Relationship(
        link_model=PostLikeLink,
        sa_relationship_kwargs={"cascade": "all, delete-orphan", "single_parent": True}
    )


class Post(SQLModel, table=True):
    id: Optional[str] = Field(default=None, primary_key=True)
    content: str
    created_at: int
    author_email: str = Field(foreign_key="user.email")
    author_name: str # Denormalized for simpler fetching, but could be derived from author relationship

    # Relationships
    author: User = Relationship(back_populates="posts")
    likes: List[User] = Relationship(link_model=PostLikeLink)