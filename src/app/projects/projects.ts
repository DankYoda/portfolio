import { Component } from '@angular/core';
import { DatePipe } from '@angular/common';
import { profile } from '../profile';
import { languageColor, repos } from './repos';

@Component({
  selector: 'app-projects',
  imports: [DatePipe],
  templateUrl: './projects.html',
  styleUrl: './projects.scss',
})
export class Projects {
  protected readonly githubUrl = `https://github.com/${profile.githubUser}`;
  protected readonly repos = repos;
  protected readonly languageColor = languageColor;
}
